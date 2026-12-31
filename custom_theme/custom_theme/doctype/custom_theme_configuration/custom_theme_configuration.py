# Copyright (c) 2026, Assimilate Technologies and contributors
# For license information, please see license.txt

import re

import frappe
from frappe import _
from frappe.model.document import Document


class CustomThemeConfiguration(Document):

    def validate(self):
        self.validate_theme_name()
        self.validate_theme_code()
        self.validate_colors()
        self.validate_font_family()

    def validate_theme_name(self):
        theme_name = (self.theme_name or "").strip()

        if not theme_name:
            frappe.throw(_("Theme Name is required."))

        duplicate = frappe.db.sql(
            """
            SELECT name
            FROM `tabCustom Theme Configuration`
            WHERE LOWER(TRIM(theme_name)) = LOWER(%s)
              AND name != %s
            LIMIT 1
            """,
            (theme_name, self.name or "")
        )

        if duplicate:
            frappe.throw(
                _('A theme with the name "{0}" already exists. '
                  'Please enter a different theme name.').format(theme_name),
                title=_("Duplicate Theme Name")
            )

        self.theme_name = theme_name

    def validate_theme_code(self):
        theme_code = (self.theme_code or "").strip()

        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", theme_code):
            frappe.throw(
                _("Theme Code must contain lowercase letters, numbers or hyphens.")
            )

        if theme_code == "default":
            frappe.throw(
                _("The theme code 'default' is reserved.")
            )

        if not self.is_new() and theme_code != self.name:
            frappe.throw(
                _("Theme Code cannot be changed after creation.")
            )

        self.theme_code = theme_code

    def validate_colors(self):
        for field in self.meta.fields:
            if field.fieldtype != "Color":
                continue

            value = (self.get(field.fieldname) or "").strip()

            if not value and not field.reqd:
                self.set(field.fieldname, None)
                continue

            if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
                frappe.throw(
                    _("{0} must be a valid HEX color.").format(field.label)
                )

            self.set(field.fieldname, value.lower())


    def validate_font_family(self):
        import json
        from pathlib import Path

        family = (self.font_family or "Default").strip()

        if family == "Default":
            self.font_family = family
            return

        directory = Path(
            frappe.get_app_path(
                "custom_theme",
                "public",
                "fonts",
                "google_fonts"
            )
        )

        fonts = set()

        for filename in ("catalog.json", "legacy_fonts.json"):
            fonts.update(json.loads(
                (directory / filename).read_text(
                    encoding="utf-8"
                )
            ))

        if family not in fonts:
            frappe.throw(_("Invalid Font Family."))

        self.font_family = family
