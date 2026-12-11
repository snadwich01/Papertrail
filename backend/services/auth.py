
import os
import jwt

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv


# Load our secret key from the .env file
load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")

# Make sure the secret key exists
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is missing from .env")


# We use the same algorithm that we used during login
ALGORITHM = "HS256"

# This allows FastAPI to receive a Bearer token
security = HTTPBearer(auto_error=False)


# Function to verify the user's JWT token
def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):

    # Check whether the user provided a token
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Please log in first."
        )

    try:

        # Get the actual token
        token = credentials.credentials

        # Decode and verify the token
        token_data = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        # Get the user ID stored inside the token
        user_id = token_data.get("sub")

        if user_id is None:
            raise jwt.InvalidTokenError("User ID missing")

        # Return the user ID
        return int(user_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):

        # Reject invalid or expired tokens
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token."
        )
