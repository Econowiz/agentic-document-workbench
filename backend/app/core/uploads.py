from pathlib import Path
from uuid import UUID

from fastapi import HTTPException, UploadFile, status

from app.domains.procurement.parser import REPO_ROOT

PDF_HEADER = b"%PDF"


async def store_pdf_upload(
    file: UploadFile,
    *,
    run_id: UUID,
    upload_storage_dir: str,
    max_upload_bytes: int,
) -> Path:
    if file.content_type not in {"application/pdf", "application/x-pdf"}:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Only PDF uploads are supported.",
        )

    upload_dir = resolve_upload_dir(upload_storage_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    destination = upload_dir / f"{run_id}.pdf"
    bytes_written = 0
    first_chunk = True

    with destination.open("wb") as output:
        while chunk := await file.read(1024 * 1024):
            if first_chunk:
                first_chunk = False
                if not chunk.startswith(PDF_HEADER):
                    output.close()
                    destination.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Uploaded file is not a valid PDF.",
                    )
            bytes_written += len(chunk)
            if bytes_written > max_upload_bytes:
                output.close()
                destination.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Uploaded PDF exceeds the configured size limit.",
                )
            output.write(chunk)

    if bytes_written == 0:
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded PDF is empty.")

    return destination


def resolve_upload_dir(upload_storage_dir: str) -> Path:
    path = Path(upload_storage_dir)
    if path.is_absolute():
        return path
    return REPO_ROOT / path
