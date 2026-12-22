import os
from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.config import settings
from app.models.user import User
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/upload", tags=["Uploads"])

ALLOWED_IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_DOC_EXT = {".pdf", ".jpg", ".jpeg", ".png", ".webp"}


async def _save_validated_file(file: UploadFile, allowed_types: list[str], allowed_ext: set[str], subdir: str) -> dict:
    filename = file.filename or "upload"
    ext = Path(filename).suffix.lower()
    content_type = (file.content_type or "").lower()

    if ext not in allowed_ext or (content_type and content_type not in allowed_types):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type. Allowed extensions: {', '.join(sorted(allowed_ext))}",
        )

    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > settings.MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum size limit ({settings.MAX_FILE_SIZE // (1024 * 1024)} MB).",
        )

    # Check basic magic bytes to reject spoofed extensions
    is_valid_sig = False
    if ext in (".jpg", ".jpeg") and data[:3] == b"\xff\xd8\xff":
        is_valid_sig = True
    elif ext == ".png" and data[:8] == b"\x89PNG\r\n\x1a\n":
        is_valid_sig = True
    elif ext == ".webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        is_valid_sig = True
    elif ext == ".pdf" and data[:4] == b"%PDF":
        is_valid_sig = True

    if not is_valid_sig:
        raise HTTPException(status_code=400, detail="File content does not match its declared type.")

    upload_root = Path(settings.UPLOAD_DIR) / subdir
    upload_root.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    dest = upload_root / safe_name
    dest.write_bytes(data)

    return {
        "url": f"/api/uploads/{subdir}/{safe_name}",
        "filename": safe_name,
        "content_type": content_type or f"file/{ext.lstrip('.')}",
        "size": len(data),
    }


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    return await _save_validated_file(file, settings.ALLOWED_IMAGE_TYPES, ALLOWED_IMAGE_EXT, "images")


@router.post("/document")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    return await _save_validated_file(file, settings.ALLOWED_DOCUMENT_TYPES, ALLOWED_DOC_EXT, "documents")
