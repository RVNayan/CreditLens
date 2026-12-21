
import io
from pathlib import Path

import pymupdf
from PIL import Image, ImageOps, UnidentifiedImageError


IMAGE_FORMATS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".tif",
    ".tiff",
    ".bmp",
    ".webp",
    ".gif",
}


def extract_pdf_text(contents: bytes):
    """
    Extract native PDF text first.
    Use Tesseract OCR when a page has no native text.
    """

    document = pymupdf.open(
        stream=contents,
        filetype="pdf"
    )

    pages = []

    try:
        page_count = len(document)

        for page_number, page in enumerate(document, start=1):

            text = page.get_text("text").strip()

            if not text:
                text_page = page.get_textpage_ocr(
                    language="eng",
                    dpi=200,
                    full=True
                )

                text = page.get_text(
                    "text",
                    textpage=text_page
                ).strip()

            pages.append({
                "page": page_number,
                "text": text
            })

    finally:
        document.close()

    extracted_text = "\n\n".join(
        f"PAGE {page['page']}:\n{page['text']}"
        for page in pages
        if page["text"]
    )

    return extracted_text, page_count


def extract_image_text(contents: bytes):
    """
    Normalize common raster image formats to PNG
    and extract text using PyMuPDF + Tesseract.

    Supports multiple frames in TIFF and GIF.
    """

    pages = []

    try:
        image = Image.open(io.BytesIO(contents))

        with image:
            frame_count = getattr(image, "n_frames", 1)

            for frame_number in range(frame_count):

                image.seek(frame_number)

                # Correct image orientation using EXIF metadata
                frame = ImageOps.exif_transpose(image.copy())

                # Normalize image to RGB/RGBA-compatible PNG
                if frame.mode not in ("RGB", "RGBA"):
                    frame = frame.convert("RGB")

                image_buffer = io.BytesIO()
                frame.save(image_buffer, format="PNG")

                png_bytes = image_buffer.getvalue()

                # Open normalized image using PyMuPDF
                document = pymupdf.open(
                    stream=png_bytes,
                    filetype="png"
                )

                try:
                    page = document[0]

                    text_page = page.get_textpage_ocr(
                        language="eng",
                        dpi=300,
                        full=True
                    )

                    text = page.get_text(
                        "text",
                        textpage=text_page
                    ).strip()

                    pages.append({
                        "page": frame_number + 1,
                        "text": text
                    })

                finally:
                    document.close()
                    frame.close()

        extracted_text = "\n\n".join(
            f"IMAGE FRAME {page['page']}:\n{page['text']}"
            for page in pages
            if page["text"]
        )

        return extracted_text, len(pages)

    except (UnidentifiedImageError, OSError, ValueError) as e:
        raise ValueError(
            f"Unable to process image: {str(e)}"
        )


def extract_file_text(contents: bytes, filename: str):
    """
    Dispatch extraction based on file extension.
    """

    extension = Path(filename).suffix.lower()

    if extension == ".pdf":

        if not contents.startswith(b"%PDF-"):
            raise ValueError("Invalid PDF file")

        return extract_pdf_text(contents)

    elif extension in IMAGE_FORMATS:

        return extract_image_text(contents)

    else:
        raise ValueError(
            f"Unsupported file format: {extension}"
        )
