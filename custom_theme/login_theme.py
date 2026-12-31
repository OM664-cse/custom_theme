import json
from pathlib import Path

import frappe
from frappe import _

PARENT = "__global"
KEY = "custom_theme_login_preference"


def check_admin():
    frappe.only_for("System Manager")


def load_themes():
    directory = Path(
        frappe.get_app_path(
            "custom_theme", "public", "login_themes"
        )
    )

    return [
        json.loads(file.read_text())
        for file in sorted(directory.glob("*.json"))
    ]


@frappe.whitelist()
def get_themes():
    check_admin()
    return load_themes()


@frappe.whitelist()
def get_preference():
    check_admin()

    return frappe.db.get_default(
        KEY, parent=PARENT
    ) or "default"


@frappe.whitelist(methods=["POST"])
def save_preference(theme):
    check_admin()

    available = {
        item["value"] for item in load_themes()
    }

    if theme == "custom" and get_custom_login():
        available.add("custom")

    if theme != "default" and theme not in available:
        frappe.throw(_("Invalid login theme."))

    frappe.defaults.set_default(
        KEY, theme, parent=PARENT
    )

    return theme


@frappe.whitelist(allow_guest=True, methods=["GET"])
def get_active_theme():
    selected = frappe.db.get_default(
        KEY, parent=PARENT
    ) or "default"

    if selected == "custom":
        image = frappe.db.get_default(
            "custom_theme_uploaded_login",
            parent=PARENT
        )

        if not image:
            return {}

        theme = next(
            item for item in load_themes()
            if item["value"] == "corporate-blue"
        )

        return dict(
            theme,
            value="custom",
            background_image=image
        )

    if selected == "default":
        return {}

    return next(
        (
            item for item in load_themes()
            if item["value"] == selected
        ),
        {}
    )


@frappe.whitelist()
def get_custom_login():
    check_admin()

    return frappe.db.get_default(
        "custom_theme_uploaded_login",
        parent=PARENT
    ) or ""


@frappe.whitelist(methods=["POST"])
def upload_custom_login(image):

    import base64
    import io
    import uuid
    from PIL import Image, ImageOps
    from frappe.utils.file_manager import save_file

    check_admin()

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

    previous = get_custom_login()
    selected = get_preference()

    file = save_file(
        "ct-login-" + uuid.uuid4().hex + ".webp",
        output.getvalue(),
        None,
        None,
        is_private=0
    )

    frappe.defaults.set_default(
        "custom_theme_uploaded_login",
        file.file_url,
        parent=PARENT
    )



    return file.file_url




@frappe.whitelist(methods=["POST"])
def remove_custom_login():
    check_admin()

    frappe.defaults.set_default(
        "custom_theme_uploaded_login",
        "",
        parent=PARENT
    )

    if get_preference() == "custom":
        save_preference("default")

    return True
