import base64
import binascii
from io import BytesIO
from PIL import Image, ImageOps, UnidentifiedImageError
import os
import jwt

from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Depends
from services.auth import get_current_user
from pydantic import BaseModel, Field

from sqlalchemy import text
from database import engine

from pwdlib import PasswordHash

# Load secret key from the .env file
load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")

# Check that the secret key exists
if not SECRET_KEY:
    raise RuntimeError("SECRET_KEY is missing from .env")

# JWT settings
ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 60


# Create a router for user-related endpoints
router = APIRouter(
    prefix="/users",
    tags=["Users"]
)


# Create a password hashing tool
password_hasher = PasswordHash.recommended()


# Define the information required for registration
class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=8)

# Define the information needed for login
class UserLogin(BaseModel):
    email: str
    password: str

# Register a new user
@router.post("/register")
def register_user(user: UserCreate):

    # Remove unnecessary spaces and make email lowercase
    full_name = user.full_name.strip()
    email = user.email.strip().lower()

    # Check that the email looks valid
    if "@" not in email:
        raise HTTPException(
            status_code=400,
            detail="Please enter a valid email address."
        )

    # Check that the name is not empty
    if not full_name:
        raise HTTPException(
            status_code=400,
            detail="Name cannot be empty."
        )

    try:

        # Connect to the database
        with engine.begin() as connection:

            # Check whether this email is already registered
            existing_user = connection.execute(
                text("""
                    SELECT user_id
                    FROM `user`
                    WHERE email = :email
                """),
                {"email": email}
            ).fetchone()

            # Stop registration if the email already exists
            if existing_user:
                raise HTTPException(
                    status_code=409,
                    detail="This email is already registered."
                )

            # Generate a new user ID
            user_id = connection.execute(
                text("""
                    SELECT COALESCE(MAX(user_id), 0) + 1
                    FROM `user`
                """)
            ).fetchone()[0]

            # Hash the password before storing it
            hashed_password = password_hasher.hash(user.password)

            # Insert the new user into the database
            connection.execute(
                text("""
                    INSERT INTO `user`
                    (user_id, full_name, email, password_hash)
                    VALUES
                    (:user_id, :full_name, :email, :password_hash)
                """),
                {
                    "user_id": user_id,
                    "full_name": full_name,
                    "email": email,
                    "password_hash": hashed_password
                }
            )

        # Return a success message
        return {
            "message": "Account created successfully!",
            "user_id": user_id,
            "full_name": full_name,
            "email": email
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not create your account."
        )


# Login an existing user
@router.post("/login")
def login_user(user: UserLogin):

    # Convert email to lowercase and remove spaces
    email = user.email.strip().lower()

    # Connect to the database
    with engine.connect() as connection:

        # Find the user using their email
        result = connection.execute(
            text("""
                SELECT user_id, full_name, password_hash
                FROM `user`
                WHERE email = :email
            """),
            {"email": email}
        )

        existing_user = result.fetchone()

    # Check whether the user exists
    if not existing_user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    # Check whether the entered password matches the stored hash
    password_is_correct = password_hasher.verify(
        user.password,
        existing_user[2]
    )

    if not password_is_correct:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    # Create the information stored inside the JWT token
    token_data = {
        "sub": str(existing_user[0]),
        "exp": datetime.now(timezone.utc)
        + timedelta(minutes=TOKEN_EXPIRE_MINUTES)
    }

    # Generate the JWT token
    access_token = jwt.encode(
        token_data,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    # Return the token to the user
    return {
        "message": "Login successful!",
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": existing_user[0],
        "full_name": existing_user[1]
    }


# Get information about the currently logged-in user
@router.get("/me")
def get_my_account(
    user_id: int = Depends(get_current_user)
):

    # Connect to the database
    with engine.connect() as connection:

        # Find the user using the ID from their JWT token
        result = connection.execute(
            text("""
                SELECT user_id, full_name, email, profile_picture
                FROM `user`
                WHERE user_id = :user_id
            """),
            {"user_id": user_id}
        )

        existing_user = result.fetchone()

    # Check whether the user still exists
    if not existing_user:
        raise HTTPException(
            status_code=404,
            detail="User not found."
        )

    # Return the user's information
    return {
        "user_id": existing_user[0],
        "full_name": existing_user[1],
        "email": existing_user[2],
        "profile_picture": existing_user[3]
    }


# Accept only bounded image data and store a freshly encoded JPEG.
class ProfilePictureUpdate(BaseModel):
    image: str = Field(..., max_length=2800000)


@router.put("/me/profile-picture")
def update_profile_picture(body: ProfilePictureUpdate, user_id: int = Depends(get_current_user)):
    try:
        raw = base64.b64decode(body.image, validate=True)
        if len(raw) > 2 * 1024 * 1024:
            raise ValueError("Image too large")
        with Image.open(BytesIO(raw)) as source:
            if source.format not in ("JPEG", "PNG", "WEBP") or source.width * source.height > 16000000:
                raise ValueError("Unsupported image")
            image = ImageOps.fit(ImageOps.exif_transpose(source).convert("RGB"), (256, 256))
            output = BytesIO()
            image.save(output, format="JPEG", quality=85)
        picture = "data:image/jpeg;base64," + base64.b64encode(output.getvalue()).decode("ascii")
    except (ValueError, OSError, binascii.Error, Image.DecompressionBombError, UnidentifiedImageError):
        raise HTTPException(status_code=400, detail="Choose a valid JPG, PNG or WebP image under 2 MB.")
    with engine.begin() as connection:
        connection.execute(text("UPDATE `user` SET profile_picture = :picture WHERE user_id = :user_id"),
                           {"picture": picture, "user_id": user_id})
    return {"profile_picture": picture}


@router.delete("/me/profile-picture")
def remove_profile_picture(user_id: int = Depends(get_current_user)):
    with engine.begin() as connection:
        connection.execute(text("UPDATE `user` SET profile_picture = NULL WHERE user_id = :user_id"),
                           {"user_id": user_id})
    return {"profile_picture": None}
