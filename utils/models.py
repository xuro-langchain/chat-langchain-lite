"""Centralized model initialization"""

import os
from pathlib import Path

from dotenv import load_dotenv

# Resolve the repo-root .env from this file rather than the caller's CWD:
# the previous relative "../.env" pointed outside the repo and silently
# loaded nothing, leaving the app dependent on whoever imported it first.
load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent / ".env", override=True)

from langchain.chat_models import init_chat_model

# --- Default: OpenAI, direct ---
# model = init_chat_model("openai:gpt-4.1-mini")

# --- OpenAI via the LangSmith LLM Gateway ---
# Routes every model call through the LangSmith Gateway so that workspace
# policies (PII / secrets / allow-lists / cost caps) are enforced.
# MODEL_CONFIG is the single source the frontend's Gateway pane reads.
MODEL_CONFIG = {
    "model": "gpt-4o-mini",
    "provider": "openai",
    "base_url": "https://gateway.smith.langchain.com/openai/v1",
}


def get_model(model_id: str | None = None):
    """Build the chat model, honoring the CHAT_LANGCHAIN_LITE_MODEL override.

    Resolved per call rather than once at import so that setup.py's baseline
    experiments — which set CHAT_LANGCHAIN_LITE_MODEL between runs — actually
    switch models instead of only relabeling the trace metadata.
    """
    return init_chat_model(
        model=model_id or os.getenv("CHAT_LANGCHAIN_LITE_MODEL") or MODEL_CONFIG["model"],
        model_provider=MODEL_CONFIG["provider"],
        base_url=MODEL_CONFIG["base_url"],
        api_key=os.environ["LANGSMITH_API_KEY_GATEWAY"],
        max_tokens=int(os.getenv("CHAT_LANGCHAIN_LITE_MAX_TOKENS", "2000")),
        temperature=0,
    )


# --- Anthropic ---
# model = init_chat_model("anthropic:claude-sonnet-4-5")

# --- Azure OpenAI ---
# from langchain_openai import AzureChatOpenAI
# model = AzureChatOpenAI(azure_deployment="gpt-4.1-mini", streaming=True)

# --- AWS Bedrock ---
# from langchain_aws import ChatBedrockConverse
# model = ChatBedrockConverse(
#     provider="anthropic",
#     model_id="anthropic.claude-sonnet-4-20250514-v1:0",
# )
