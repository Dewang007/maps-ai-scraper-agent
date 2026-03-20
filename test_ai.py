import asyncio
from ai_client import ai_client
from ai_config import config

async def test_groq():
    print(f"Testing Groq with model: {config.get_full_model_name()}")
    messages = [{"role": "user", "content": "Say 'Groq is active' if you can hear me."}]
    try:
        response = await ai_client.chat_completion(messages=messages)
        print(f"Response: {response}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_groq())
