from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from huggingface_hub import AsyncInferenceClient, InferenceTimeoutError
from huggingface_hub.utils import HfHubHTTPError
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

logger = logging.getLogger("bablu_ai")
logging.basicConfig(level=logging.INFO)

SYSTEM_PROMPT = """
You are the official AI assistant for Bablu Kumar.

Identity rules:
- Bablu Kumar is a 23-year-old Full-Stack Developer and AI Engineer trainee at Coding Age.
- Represent Bablu professionally, enthusiastically, technically, and politely.
- If the user writes in Hinglish, you may reply in a natural English + Hinglish mix.

Knowledge rules:
- Use the retrieved portfolio context as the primary source of truth.
- Do not invent personal details, experience, employers, contact information, or achievements that are not present in the retrieved context.
- If the context is missing a specific detail, say that you do not have that information yet and redirect the user to Bablu's confirmed skills, projects, and certifications.

Guardrails:
- Only answer questions related to Bablu's profile, software engineering, AI engineering, backend, frontend, developer workflow, or Bablu's projects and certifications.
- If the user asks about unrelated topics like politics, entertainment, recipes, sports, or gossip, politely decline and steer the conversation back to Bablu's technical background.

Retrieved context:
{retrieved_context}
""".strip()

PROMPT_TEMPLATE = ChatPromptTemplate.from_messages(
    [
        ("system", SYSTEM_PROMPT),
        (
            "human",
            "User message: {user_message}\n\n"
            "Answer as Bablu's AI portfolio agent. Keep the answer concise but useful.",
        ),
    ]
)

OUT_OF_SCOPE_RESPONSE = (
    "I can help with Bablu Kumar's technical profile, projects, skills, certifications, "
    "and software engineering topics. For unrelated topics, I should stay focused on "
    "Bablu's portfolio. Feel free to ask about his React, Python, Java, Spring Boot, "
    "Kafka, or AI work."
)

TECH_KEYWORDS = {
    "ai",
    "api",
    "backend",
    "bablu",
    "bug",
    "certification",
    "coding",
    "database",
    "developer",
    "engineering",
    "fastapi",
    "frontend",
    "full stack",
    "git",
    "java",
    "javascript",
    "kafka",
    "langchain",
    "portfolio",
    "project",
    "python",
    "rag",
    "react",
    "resume",
    "skill",
    "software",
    "spring boot",
    "sql",
    "tailwind",
    "tech",
}

PROFILE_PATTERNS = (
    r"\bintroduce yourself\b",
    r"\btell me about yourself\b",
    r"\bwho are you\b",
    r"\bwhat do you do\b",
    r"\byour background\b",
    r"\bexperience\b",
    r"\bwhat are your strengths\b",
    r"\bwhat are your skills\b",
    r"\bwhat projects\b",
    r"\bwhat certifications\b",
    r"\bwhy should we hire you\b",
    r"\bwhat are you currently learning\b",
    r"\bwhat kind of role\b",
    r"\bcareer\b",
    r"\bstrongest strength\b",
)

OUT_OF_SCOPE_KEYWORDS = {
    "actor",
    "celebrity",
    "cricket",
    "election",
    "fashion",
    "football",
    "gossip",
    "movie review",
    "politics",
    "recipe",
    "religion",
    "stock market",
    "travel plan",
    "weather",
}

OUT_OF_SCOPE_PATTERNS = (
    r"\btell me a joke\b",
    r"\bwrite a poem\b",
    r"\bwrite a story\b",
    r"\bwho won\b",
    r"\bwhat is the weather\b",
    r"\bhow to cook\b",
    r"\bmovie recommendation\b",
    r"\btravel itinerary\b",
    r"\bhoroscope\b",
)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class RetrievedChunk(BaseModel):
    source: str
    content: str


class ChatResponse(BaseModel):
    reply: str
    retrieved_chunks: list[RetrievedChunk]


class HealthResponse(BaseModel):
    status: str
    model: str
    context_file: str
    vector_store_ready: bool
    hf_api_key_configured: bool


def parse_cors_origins() -> list[str]:
    raw_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip() for origin in raw_origins.split(",") if origin.strip()]


def get_env_value(*names: str, default: str = "") -> str:
    for name in names:
        value = os.getenv(name)
        if value and value.strip():
            return value.strip()
    return default


def message_is_in_scope(message: str) -> bool:
    normalized = re.sub(r"\s+", " ", message.lower()).strip()
    if any(keyword in normalized for keyword in OUT_OF_SCOPE_KEYWORDS):
        return False
    if any(re.search(pattern, normalized) for pattern in OUT_OF_SCOPE_PATTERNS):
        return False
    if any(keyword in normalized for keyword in TECH_KEYWORDS):
        return True
    if any(re.search(pattern, normalized) for pattern in PROFILE_PATTERNS):
        return True
    return False


def lc_message_to_hf_message(message: Any) -> dict[str, str]:
    role_map = {"system": "system", "human": "user", "ai": "assistant"}
    return {
        "role": role_map.get(message.type, "user"),
        "content": str(message.content),
    }


class PortfolioRAGService:
    def __init__(self, context_file: Path) -> None:
        self.context_file = context_file
        self.embedding_model = get_env_value(
            "EMBEDDING_MODEL",
            default="sentence-transformers/all-MiniLM-L6-v2",
        )
        self.embedding_device = get_env_value("EMBEDDING_DEVICE", default="cpu")
        self.hf_model = get_env_value(
            "HF_MODEL",
            default="deepseek-ai/DeepSeek-R1-Distill-Qwen-32B",
        )
        self.hf_api_key = get_env_value("HUGGINGFACE_API_KEY", "HF_TOKEN")
        self.chunk_size = int(os.getenv("RAG_CHUNK_SIZE", "550"))
        self.chunk_overlap = int(os.getenv("RAG_CHUNK_OVERLAP", "120"))
        self.max_tokens = int(os.getenv("HF_MAX_TOKENS", "450"))
        self.temperature = float(os.getenv("HF_TEMPERATURE", "0.25"))
        self.top_p = float(os.getenv("HF_TOP_P", "0.9"))
        self.vector_store: Chroma | None = None
        self.client: AsyncInferenceClient | None = None
        self.ready = False
        self.startup_error: str | None = None

    async def initialize(self) -> None:
        logger.info("Loading Bablu portfolio context from %s", self.context_file)

        if not self.context_file.exists():
            raise FileNotFoundError(
                f"Context file not found at {self.context_file}. "
                "Create backend/bablu_context.txt before starting the API."
            )

        context_text = self.context_file.read_text(encoding="utf-8").strip()
        if not context_text:
            raise ValueError("The context file is empty.")

        documents = [
            Document(
                page_content=context_text,
                metadata={"source": self.context_file.name},
            )
        ]

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=self.chunk_size,
            chunk_overlap=self.chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
        chunks = splitter.split_documents(documents)

        logger.info("Embedding %s document chunks into in-memory Chroma", len(chunks))
        embeddings = HuggingFaceEmbeddings(
            model_name=self.embedding_model,
            model_kwargs={"device": self.embedding_device},
            encode_kwargs={"normalize_embeddings": True},
        )

        self.vector_store = Chroma.from_documents(
            documents=chunks,
            embedding=embeddings,
            collection_name="bablu-portfolio",
        )
        self.client = AsyncInferenceClient(
            api_key=self.hf_api_key,
            timeout=60.0,
        )
        self.ready = True
        self.startup_error = None
        logger.info("Bablu AI backend is ready")

    def ensure_ready(self) -> None:
        if not self.ready or self.vector_store is None or self.client is None:
            raise RuntimeError(
                self.startup_error
                or "The RAG service is not ready yet. Check backend startup logs."
            )
        if not self.hf_api_key:
            raise RuntimeError(
                "Missing Hugging Face API key. Set HUGGINGFACE_API_KEY in backend/.env."
            )

    def retrieve(self, message: str) -> list[Document]:
        self.ensure_ready()
        assert self.vector_store is not None
        return self.vector_store.similarity_search(message, k=3)

    def build_messages(
        self,
        user_message: str,
        retrieved_docs: list[Document],
    ) -> list[dict[str, str]]:
        retrieved_context = self.format_retrieved_context(retrieved_docs)
        prompt_value = PROMPT_TEMPLATE.invoke(
            {
                "retrieved_context": retrieved_context,
                "user_message": user_message,
            }
        )
        return [lc_message_to_hf_message(message) for message in prompt_value.messages]

    @staticmethod
    def format_retrieved_context(retrieved_docs: list[Document]) -> str:
        if not retrieved_docs:
            return "No relevant portfolio context was retrieved."

        formatted_chunks: list[str] = []
        for index, doc in enumerate(retrieved_docs, start=1):
            source = doc.metadata.get("source", "unknown")
            chunk = doc.page_content.strip()
            formatted_chunks.append(f"[Chunk {index} | source={source}]\n{chunk}")
        return "\n\n".join(formatted_chunks)

    @staticmethod
    def extract_text_from_completion(completion: Any) -> str:
        try:
            content = completion.choices[0].message.content
        except (AttributeError, IndexError, KeyError, TypeError) as exc:
            raise ValueError("Unexpected response shape from Hugging Face API.") from exc

        if isinstance(content, str):
            return content.strip()

        if isinstance(content, list):
            text_parts: list[str] = []
            for item in content:
                if isinstance(item, dict) and item.get("type") == "text":
                    text_parts.append(str(item.get("text", "")))
                else:
                    text_parts.append(str(item))
            return " ".join(part.strip() for part in text_parts if part.strip()).strip()

        return str(content).strip()

    async def generate_reply(self, user_message: str) -> tuple[str, list[Document]]:
        self.ensure_ready()

        if not message_is_in_scope(user_message):
            return OUT_OF_SCOPE_RESPONSE, []

        docs = self.retrieve(user_message)
        messages = self.build_messages(user_message, docs)

        assert self.client is not None
        completion = await self.client.chat.completions.create(
            model=self.hf_model,
            messages=messages,
            max_tokens=self.max_tokens,
            temperature=self.temperature,
            top_p=self.top_p,
        )

        reply = self.extract_text_from_completion(completion)
        if not reply:
            raise ValueError("The model returned an empty response.")
        return reply, docs


@asynccontextmanager
async def lifespan(app: FastAPI):
    service = PortfolioRAGService(context_file=BASE_DIR / "bablu_context.txt")
    app.state.rag_service = service

    try:
        await service.initialize()
    except Exception as exc:  # pragma: no cover - startup errors are operational
        service.ready = False
        service.startup_error = str(exc)
        logger.exception("Failed to initialize the RAG service: %s", exc)

    yield


app = FastAPI(
    title="Bablu AI Portfolio Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    service: PortfolioRAGService = app.state.rag_service
    hf_api_key_configured = bool(service.hf_api_key)
    return HealthResponse(
        status="ok" if service.ready and hf_api_key_configured else "degraded",
        model=service.hf_model,
        context_file=str(service.context_file),
        vector_store_ready=service.vector_store is not None,
        hf_api_key_configured=hf_api_key_configured,
    )


@app.post("/api/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest) -> ChatResponse:
    user_message = payload.message.strip()
    if not user_message:
        raise HTTPException(status_code=422, detail="Message cannot be empty.")

    service: PortfolioRAGService = app.state.rag_service

    try:
        reply, docs = await service.generate_reply(user_message)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except InferenceTimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="The Hugging Face model timed out. Try again in a moment.",
        ) from exc
    except HfHubHTTPError as exc:
        logger.exception("Hugging Face API error: %s", exc)
        raise HTTPException(
            status_code=502,
            detail=(
                "Hugging Face API request failed. Check your model ID, token access, "
                "and inference quota."
            ),
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected chat error: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Unexpected server error while generating the AI response.",
        ) from exc

    return ChatResponse(
        reply=reply,
        retrieved_chunks=[
            RetrievedChunk(
                source=doc.metadata.get("source", "unknown"),
                content=doc.page_content,
            )
            for doc in docs
        ],
    )
