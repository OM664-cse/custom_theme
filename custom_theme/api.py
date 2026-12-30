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
        "menu_icon_configuration"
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
