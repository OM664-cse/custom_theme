import frappe
from frappe import _


def get_current_user():
    user = frappe.session.user

    if not user or user == "Guest":
        frappe.throw(
            _("Please log in first."),
            frappe.PermissionError
        )

    return user


def is_valid_theme(theme):
    if theme == "default":
        return True

    return bool(frappe.db.exists(
        "Custom Theme Configuration",
        {
            "theme_code": theme,
            "enabled": 1
        }
    ))


@frappe.whitelist()
def get_available_themes():
    get_current_user()

    meta = frappe.get_meta("Custom Theme Configuration")

    color_fields = [
        field.fieldname
        for field in meta.fields
        if field.fieldtype == "Color"
    ]

    fields = [
        "theme_name",
        "theme_code",
        "base_theme",
        "font_family",
        "font_size",
        "icon_size",
        "menu_icon_configuration",
        
    ] + color_fields

    return frappe.get_all(
        "Custom Theme Configuration",
        filters={"enabled": 1},
        fields=fields,
        order_by="theme_name asc"
    )


@frappe.whitelist()
def get_theme_preference():
    user = get_current_user()

    selected_theme = frappe.db.get_value(
        "Custom Theme Preference",
        {"user": user},
        "selected_theme"
    )

    if not selected_theme or not is_valid_theme(selected_theme):
        return "default"

    return selected_theme


@frappe.whitelist(methods=["POST"])
def save_theme_preference(theme):
    user = get_current_user()

    if not isinstance(theme, str) or not theme:
        frappe.throw(_("Invalid theme selected."))

    if not is_valid_theme(theme):
        frappe.throw(_("Invalid or disabled theme selected."))

    existing = frappe.db.get_value(
        "Custom Theme Preference",
        {"user": user},
        "name"
    )

    if existing:
        doc = frappe.get_doc(
            "Custom Theme Preference",
            existing
        )

        doc.selected_theme = theme
        doc.save(ignore_permissions=True)

    else:
        doc = frappe.get_doc({
            "doctype": "Custom Theme Preference",
            "user": user,
            "selected_theme": theme
        })

        doc.insert(ignore_permissions=True)

    return {
        "user": user,
        "selected_theme": doc.selected_theme
    }


@frappe.whitelist(methods=["POST"])
def save_menu_icon(theme, menu_key, icon_name=None):
    import json
    from pathlib import Path

    get_current_user()

    if theme == "default" or theme != get_theme_preference():
        frappe.throw(_("Please apply a custom theme first."))

    if not isinstance(menu_key, str) or not menu_key.strip():
        frappe.throw(_("Invalid menu."))

    if len(menu_key) > 500:
        frappe.throw(_("Invalid menu key."))

    doc = frappe.get_doc("Custom Theme Configuration", theme)
    doc.check_permission("write")

    if not doc.enabled:
        frappe.throw(_("This theme is disabled."))

    mapping = json.loads(doc.menu_icon_configuration or "{}")

    if not isinstance(mapping, dict):
        frappe.throw(_("Invalid icon configuration."))

    if icon_name:
        if not isinstance(icon_name, str):
            frappe.throw(_("Invalid icon name."))

        public = Path(__file__).parent / "public"

        if icon_name.startswith("fluent:"):
            library = (
                public / "icons" / "fluent_color" / "icons.json"
            )

            valid_icons = json.loads(
                library.read_text(encoding="utf-8")
            ).get("icons", {})

            if icon_name.removeprefix("fluent:") not in valid_icons:
                frappe.throw(_("Invalid Fluent Color Icon."))

        else:
            library = (
                public / "fonts" / "material_symbols"
                / "material_symbols_outlined.codepoints"
            )

            valid_icons = {
                line.split()[0]
                for line in library.read_text().splitlines()
                if len(line.split()) == 2
            }

            if icon_name not in valid_icons:
                frappe.throw(_("Invalid Material Symbol."))

        mapping[menu_key] = icon_name

    else:
        mapping.pop(menu_key, None)

    doc.menu_icon_configuration = json.dumps(mapping)
    doc.save()

    return mapping


@frappe.whitelist(methods=["POST"])
def upload_menu_logo(theme, menu_key, content):
    import base64
    import json
    import re
    import uuid

    from io import BytesIO
    from PIL import Image
    from frappe.utils.file_manager import save_file

    get_current_user()

    if theme == "default" or theme != get_theme_preference():
        frappe.throw(_("Please apply a custom theme first."))

    if not isinstance(menu_key, str) or not menu_key.strip():
        frappe.throw(_("Invalid menu."))

    if len(menu_key) > 500:
        frappe.throw(_("Invalid menu key."))

    doc = frappe.get_doc("Custom Theme Configuration", theme)
    doc.check_permission("write")

    if not doc.enabled:
        frappe.throw(_("This theme is disabled."))

    mapping = json.loads(doc.menu_icon_configuration or "{}")

    if not isinstance(mapping, dict):
        frappe.throw(_("Invalid icon configuration."))

    if not isinstance(content, str) or len(content) > 2800000:
        frappe.throw(_("Invalid or oversized logo."))

    match = re.fullmatch(
        r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)",
        content
    )

    if not match:
        frappe.throw(_("Only PNG, JPG and WebP are supported."))

    try:
        raw = base64.b64decode(match.group(2), validate=True)

        if len(raw) > 2 * 1024 * 1024:
            raise ValueError("File too large")

        with Image.open(BytesIO(raw)) as image:
            if image.format not in {"PNG", "JPEG", "WEBP"}:
                raise ValueError("Unsupported image")

            if image.width * image.height > 16000000:
                raise ValueError("Image dimensions too large")

            image.load()
            image = image.convert("RGBA")
            image.thumbnail((512, 512))

            output = BytesIO()
            image.save(output, format="PNG")

    except Exception:
        frappe.throw(_("Invalid or unsupported logo image."))

    file_doc = save_file(
        "ct-logo-" + uuid.uuid4().hex + ".png",
        output.getvalue(),
        doc.doctype,
        doc.name,
        is_private=0
    )

    if not re.fullmatch(
        r"/files/[a-zA-Z0-9_-]+\.png",
        file_doc.file_url or ""
    ):
        frappe.throw(_("Invalid logo file URL."))

    mapping[menu_key] = "upload:" + file_doc.file_url

    doc.menu_icon_configuration = json.dumps(mapping)
    doc.save()

    return mapping
