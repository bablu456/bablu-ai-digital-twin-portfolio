const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function parseResponse(response) {
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      payload.detail ??
        "The frontend could not reach the Bablu AI backend.",
    );
  }

  return payload;
}

export async function fetchHealth(signal) {
  const response = await fetch(`${API_BASE_URL}/api/health`, {
    method: "GET",
    signal,
  });

  return parseResponse(response);
}

export async function sendChatMessage(message, signal) {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message }),
    signal,
  });

  return parseResponse(response);
}
