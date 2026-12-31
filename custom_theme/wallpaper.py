from pathlib import Path

import frappe
from frappe import _
from custom_theme.api import get_current_user


@frappe.whitelist()
def get_wallpapers():
    get_current_user()

    directory = Path(
        frappe.get_app_path(
            "custom_theme", "public", "wallpapers"
        )
    )

    return [
        {
            "name": file.stem.replace("-", " ").title(),
            "value": file.name,
            "image": "/assets/custom_theme/wallpapers/" + file.name
        }
        for file in sorted(directory.glob("*.svg"))
    ]


@frappe.whitelist()
def get_preference():
    user = get_current_user()

    return frappe.db.get_default(
        "custom_theme_wallpaper",
        parent=user
    ) or "default"


@frappe.whitelist(methods=["POST"])
def save_preference(wallpaper):
    user = get_current_user()

    available = {
        item["value"] for item in get_wallpapers()
    }

    custom = get_custom_wallpaper()

    if custom:
        available.add(custom)

    if wallpaper != "default" and wallpaper not in available:
        frappe.throw(_("Invalid wallpaper selected."))

    frappe.defaults.set_default(
        "custom_theme_wallpaper",
        wallpaper,
        parent=user
    )

    return wallpaper


@frappe.whitelist()
def get_text_colour():
    user = get_current_user()

    return frappe.db.get_default(
        "custom_wallpaper_text_colour",
        parent=user
    ) or "default"


@frappe.whitelist(methods=["POST"])
def save_text_colour(colour):
    import re

    user = get_current_user()

    if colour != "default" and (not isinstance(colour, str) or not re.fullmatch(
        r"#[0-9a-fA-F]{6}", colour
    )):
        frappe.throw(_("Invalid text colour."))

    frappe.defaults.set_default(
        "custom_wallpaper_text_colour",
        colour,
        parent=user
    )

    return colour


@frappe.whitelist()
def get_custom_wallpaper():
    user = get_current_user()

    return frappe.db.get_default(
        "custom_theme_uploaded_wallpaper",
        parent=user
    ) or ""


@frappe.whitelist(methods=["POST"])
def upload_custom_wallpaper(image):
    import base64
    import io
    import uuid
    from PIL import Image, ImageOps
    from frappe.utils.file_manager import save_file

    user = get_current_user()

    if not isinstance(image, str) or "," not in image:
        frappe.throw(_("Invalid image."))

    header, encoded = image.split(",", 1)

    if header not in {
        "data:image/png;base64",
        "data:image/jpeg;base64",
        "data:image/webp;base64"
    }:
        frappe.throw(_("Select a PNG, JPG or WebP image."))

    if len(encoded) > 7 * 1024 * 1024:
        frappe.throw(_("Maximum image size is 5 MB."))

    try:
        raw = base64.b64decode(encoded, validate=True)

        if len(raw) > 5 * 1024 * 1024:
            raise ValueError("File too large")

        picture = Image.open(io.BytesIO(raw))

        if picture.format not in {"PNG", "JPEG", "WEBP"}:
            raise ValueError("Invalid image format")

        if picture.width * picture.height > 25000000:
            raise ValueError("Image dimensions too large")

        picture = ImageOps.exif_transpose(picture)
        picture.thumbnail((3840, 2160))
        picture = picture.convert("RGB")

        output = io.BytesIO()
        picture.save(output, format="WEBP", quality=90)

    except Exception:
        frappe.throw(_("Invalid or oversized image."))

    previous = get_custom_wallpaper()
    selected = get_preference()

    file = save_file(
        "ct-wallpaper-" + uuid.uuid4().hex + ".webp",
        output.getvalue(),
        None,
        None,
        is_private=0
    )

    frappe.defaults.set_default(
        "custom_theme_uploaded_wallpaper",
        file.file_url,
        parent=user
    )

    if previous and selected == previous:
        save_preference(file.file_url)

    return file.file_url


@frappe.whitelist(methods=["POST"])
def remove_custom_wallpaper():
    user = get_current_user()
    previous = get_custom_wallpaper()

    if previous and get_preference() == previous:
        save_preference("default")

    frappe.defaults.set_default(
        "custom_theme_uploaded_wallpaper",
        "",
        parent=user
    )

    return get_preference()
