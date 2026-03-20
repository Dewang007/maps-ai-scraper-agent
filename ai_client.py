import litellm
from ai_config import config
import json
import re
from typing import List, Optional, Dict, Any

# Configure litellm to ignore unexpected parameters for some providers if needed
litellm.drop_params = True

class AIClient:
    def __init__(self):
        self.model = config.get_full_model_name()
        
    async def chat_completion(
        self, 
        messages: List[Dict[str, str]], 
        system: Optional[str] = None,
        max_tokens: int = 4096,
        temperature: float = 0.0,
        response_format: Optional[Dict[str, Any]] = None
    ) -> str:
        """
        Unified chat completion method.
        """
        try:
            # Prepare arguments for litellm
            kwargs = {
                "model": self.model,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
            }
            
            if system:
                # litellm handles system messages differently for some providers, 
                # but usually it's just a message with role 'system'
                kwargs["messages"] = [{"role": "system", "content": system}] + messages

            if response_format:
                kwargs["response_format"] = response_format

            # Call litellm
            response = await litellm.acompletion(**kwargs)
            return response.choices[0].message.content
            
        except Exception as e:
            print(f"Error in AI completion ({self.model}): {str(e)}")
            raise e

    def extract_json(self, text: str) -> Dict[str, Any]:
        """Utility to extract JSON from AI response."""
        try:
            json_match = re.search(r'\{[\s\S]*\}', text)
            if json_match:
                return json.loads(json_match.group(0))
            return {}
        except Exception as e:
            print(f"Failed to extract JSON: {str(e)}")
            return {}

ai_client = AIClient()
