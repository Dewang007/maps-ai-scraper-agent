import os
from dotenv import load_dotenv

load_dotenv()

class AIConfig:
    PROVIDER = os.getenv("AI_PROVIDER", "groq")
    MODEL = os.getenv("AI_MODEL", "llama-3.3-70b-versatile")
    
    # Provider specific keys
    ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
    GROQ_API_KEY = os.getenv("GROQ_API_KEY")
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

    @classmethod
    def get_full_model_name(cls):
        """Returns the model name in the format expected by litellm."""
        if cls.PROVIDER == "groq":
            return f"groq/{cls.MODEL}"
        elif cls.PROVIDER == "openai":
            return cls.MODEL
        elif cls.PROVIDER == "anthropic":
            return f"anthropic/{cls.MODEL}"
        elif cls.PROVIDER == "gemini":
            return f"gemini/{cls.MODEL}"
        return cls.MODEL

config = AIConfig()
