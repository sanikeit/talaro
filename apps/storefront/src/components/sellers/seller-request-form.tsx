"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Send } from "lucide-react";

interface FormErrors {
  [key: string]: string;
}

export function SellerRequestForm() {
  const [formData, setFormData] = useState({
    business_name: "",
    contact_name: "",
    phone: "",
    city: "",
    pincode: "",
    shop_front_photo_url: "",
    bill_book_photo_url: "",
    gstin: "",
    notes: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000";

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFieldErrors({});

    const errors: FormErrors = {};
    if (!formData.business_name.trim()) {
      errors.business_name = "Business name is required";
    }
    if (!formData.contact_name.trim()) {
      errors.contact_name = "Contact name is required";
    }
    const cleanPhone = formData.phone.replace(/[\s\-\(\)]/g, "");
    if (!cleanPhone || !/^(?:\+91|91|0)?[0-9]{10}$/.test(cleanPhone)) {
      errors.phone = "Must be a valid 10-digit Indian phone number";
    }
    if (!formData.city.trim()) {
      errors.city = "City is required";
    }
    if (!formData.pincode.trim() || !/^[0-9]{6}$/.test(formData.pincode.trim())) {
      errors.pincode = "Must be a valid 6-digit PIN code";
    }
    if (!formData.shop_front_photo_url.trim()) {
      errors.shop_front_photo_url = "Shop front photo link is required";
    } else {
      try {
        const u = new URL(formData.shop_front_photo_url.trim());
        if (u.protocol !== "http:" && u.protocol !== "https:") {
          errors.shop_front_photo_url = "Must start with http:// or https://";
        }
      } catch {
        errors.shop_front_photo_url = "Please enter a valid URL";
      }
    }
    if (!formData.bill_book_photo_url.trim()) {
      errors.bill_book_photo_url = "Bill book photo link is required";
    } else {
      try {
        const u = new URL(formData.bill_book_photo_url.trim());
        if (u.protocol !== "http:" && u.protocol !== "https:") {
          errors.bill_book_photo_url = "Must start with http:// or https://";
        }
      } catch {
        errors.bill_book_photo_url = "Please enter a valid URL";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstInvalid = Object.keys(errors)[0];
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setLoading(true);

    try {
      const payload: Record<string, any> = {
        business_name: formData.business_name.trim(),
        contact_name: formData.contact_name.trim(),
        phone: formData.phone.trim(),
        city: formData.city.trim(),
        pincode: formData.pincode.trim(),
        shop_front_photo_url: formData.shop_front_photo_url.trim(),
        bill_book_photo_url: formData.bill_book_photo_url.trim(),
      };

      if (formData.gstin.trim()) payload.gstin = formData.gstin.trim();
      if (formData.notes.trim()) payload.notes = formData.notes.trim();

      const res = await fetch(`${apiUrl}/public/seller-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 201) {
        setSuccess(true);
      } else if (res.status === 400) {
        const msg = data.message || "Invalid request details. Please check the fields.";
        if (msg.includes("phone")) {
          setFieldErrors((prev) => ({ ...prev, phone: msg }));
        } else if (msg.includes("shop_front_photo_url")) {
          setFieldErrors((prev) => ({ ...prev, shop_front_photo_url: msg }));
        } else if (msg.includes("bill_book_photo_url")) {
          setFieldErrors((prev) => ({ ...prev, bill_book_photo_url: msg }));
        } else if (msg.includes("business_name")) {
          setFieldErrors((prev) => ({ ...prev, business_name: msg }));
        } else if (msg.includes("contact_name")) {
          setFieldErrors((prev) => ({ ...prev, contact_name: msg }));
        } else if (msg.includes("city")) {
          setFieldErrors((prev) => ({ ...prev, city: msg }));
        } else if (msg.includes("pincode")) {
          setFieldErrors((prev) => ({ ...prev, pincode: msg }));
        } else {
          setGeneralError(msg);
        }
      } else if (res.status === 429) {
        setGeneralError(
          data.message ||
            "Rate limit exceeded. Maximum 3 requests per phone number per hour. Please try again later."
        );
      } else {
        setGeneralError(data.message || "Failed to submit request. Please try again.");
      }
    } catch (err: any) {
      setGeneralError(
        err.message || "Network error. Please check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="talaro-card p-8 sm:p-10 text-center">
        <div className="w-14 h-14 bg-verified-bg text-verified rounded-pill flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 size={28} aria-hidden="true" />
        </div>
        <h3 className="heading-md text-ink mb-2">Application Submitted</h3>
        <p className="text-md text-ink-secondary max-w-lg mx-auto mb-6">
          Thanks! We&apos;ll review your storefront proof and reach out on WhatsApp within 48 hours.
        </p>
        <button
          type="button"
          onClick={() => {
            setFormData({
              business_name: "",
              contact_name: "",
              phone: "",
              city: "",
              pincode: "",
              shop_front_photo_url: "",
              bill_book_photo_url: "",
              gstin: "",
              notes: "",
            });
            setSuccess(false);
          }}
          className="talaro-secondary-action"
        >
          Submit another request
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="seller-application-heading"
      className="talaro-card p-6 sm:p-8"
      noValidate
    >
      <div className="mb-6 pb-5 border-b border-border">
        <h2 id="seller-application-heading" className="heading-md text-ink mb-1">
          Apply to Become a Verified Seller
        </h2>
        <p className="text-sm text-ink-secondary">
          Fill in your business details. Our verification team will review your shop proof and contact you on WhatsApp.
        </p>
      </div>

      {generalError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-card bg-negative-secondary border border-negative-secondary text-negative-on-secondary text-sm flex items-start gap-2.5"
        >
          <AlertCircle size={18} aria-hidden="true" className="shrink-0 mt-0.5" />
          <span>{generalError}</span>
        </div>
      )}

      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="business_name"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              Business / Shop Name <span className="text-negative">*</span>
            </label>
            <input
              type="text"
              id="business_name"
              name="business_name"
              required
              autoComplete="organization"
              value={formData.business_name}
              onChange={handleChange}
              placeholder="e.g. Apex Footwear"
              aria-invalid={Boolean(fieldErrors.business_name)}
              aria-describedby={fieldErrors.business_name ? "business_name-error" : undefined}
              className={`talaro-input ${
                fieldErrors.business_name ? "border-negative" : ""
              }`}
            />
            {fieldErrors.business_name && (
              <p id="business_name-error" className="mt-1 text-xs text-negative font-medium">
                {fieldErrors.business_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact_name"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              Contact Person Name <span className="text-negative">*</span>
            </label>
            <input
              type="text"
              id="contact_name"
              name="contact_name"
              required
              autoComplete="name"
              value={formData.contact_name}
              onChange={handleChange}
              placeholder="e.g. Ramesh Kumar"
              aria-invalid={Boolean(fieldErrors.contact_name)}
              aria-describedby={fieldErrors.contact_name ? "contact_name-error" : undefined}
              className={`talaro-input ${
                fieldErrors.contact_name ? "border-negative" : ""
              }`}
            />
            {fieldErrors.contact_name && (
              <p id="contact_name-error" className="mt-1 text-xs text-negative font-medium">
                {fieldErrors.contact_name}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="phone"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              WhatsApp Phone <span className="text-negative">*</span>
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              inputMode="numeric"
              required
              autoComplete="tel-national"
              value={formData.phone}
              onChange={handleChange}
              placeholder="9876543210"
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
              className={`talaro-input tabular-nums ${
                fieldErrors.phone ? "border-negative" : ""
              }`}
            />
            {fieldErrors.phone && (
              <p id="phone-error" className="mt-1 text-xs text-negative font-medium">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="city"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              City <span className="text-negative">*</span>
            </label>
            <input
              type="text"
              id="city"
              name="city"
              required
              autoComplete="address-level2"
              value={formData.city}
              onChange={handleChange}
              placeholder="e.g. Sirsa"
              aria-invalid={Boolean(fieldErrors.city)}
              aria-describedby={fieldErrors.city ? "city-error" : undefined}
              className={`talaro-input ${fieldErrors.city ? "border-negative" : ""}`}
            />
            {fieldErrors.city && (
              <p id="city-error" className="mt-1 text-xs text-negative font-medium">
                {fieldErrors.city}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="pincode"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              Pincode <span className="text-negative">*</span>
            </label>
            <input
              type="text"
              id="pincode"
              name="pincode"
              inputMode="numeric"
              required
              maxLength={6}
              autoComplete="postal-code"
              value={formData.pincode}
              onChange={handleChange}
              placeholder="125055"
              aria-invalid={Boolean(fieldErrors.pincode)}
              aria-describedby={fieldErrors.pincode ? "pincode-error" : undefined}
              className={`talaro-input tabular-nums ${
                fieldErrors.pincode ? "border-negative" : ""
              }`}
            />
            {fieldErrors.pincode && (
              <p id="pincode-error" className="mt-1 text-xs text-negative font-medium">
                {fieldErrors.pincode}
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-border pt-5 space-y-4">
          <div>
            <label
              htmlFor="shop_front_photo_url"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1"
            >
              Shop Front Photo Link <span className="text-negative">*</span>
            </label>
            <p id="shop_front_help" className="text-xs text-ink-secondary mb-1.5">
              Public photo link showing your shop signboard (Google Drive, Dropbox, or direct image URL).
            </p>
            <input
              type="url"
              id="shop_front_photo_url"
              name="shop_front_photo_url"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={formData.shop_front_photo_url}
              onChange={handleChange}
              placeholder="https://drive.google.com/..."
              aria-invalid={Boolean(fieldErrors.shop_front_photo_url)}
              aria-describedby={
                fieldErrors.shop_front_photo_url
                  ? "shop_front_help shop_front_photo_url-error"
                  : "shop_front_help"
              }
              className={`talaro-input ${
                fieldErrors.shop_front_photo_url ? "border-negative" : ""
              }`}
            />
            {fieldErrors.shop_front_photo_url && (
              <p
                id="shop_front_photo_url-error"
                className="mt-1 text-xs text-negative font-medium"
              >
                {fieldErrors.shop_front_photo_url}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="bill_book_photo_url"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1"
            >
              Bill Book / Invoice Proof Link <span className="text-negative">*</span>
            </label>
            <p id="bill_book_help" className="text-xs text-ink-secondary mb-1.5">
              Public link to a clear photo of your printed bill book or trade registration.
            </p>
            <input
              type="url"
              id="bill_book_photo_url"
              name="bill_book_photo_url"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={formData.bill_book_photo_url}
              onChange={handleChange}
              placeholder="https://drive.google.com/..."
              aria-invalid={Boolean(fieldErrors.bill_book_photo_url)}
              aria-describedby={
                fieldErrors.bill_book_photo_url
                  ? "bill_book_help bill_book_photo_url-error"
                  : "bill_book_help"
              }
              className={`talaro-input ${
                fieldErrors.bill_book_photo_url ? "border-negative" : ""
              }`}
            />
            {fieldErrors.bill_book_photo_url && (
              <p
                id="bill_book_photo_url-error"
                className="mt-1 text-xs text-negative font-medium"
              >
                {fieldErrors.bill_book_photo_url}
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-border pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="gstin"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              GSTIN (optional)
            </label>
            <input
              type="text"
              id="gstin"
              name="gstin"
              autoCorrect="off"
              spellCheck={false}
              value={formData.gstin}
              onChange={handleChange}
              placeholder="e.g. 06AAAAA0000A1Z5"
              className="talaro-input uppercase"
            />
          </div>

          <div>
            <label
              htmlFor="notes"
              className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5"
            >
              Additional Notes (optional)
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={2}
              value={formData.notes}
              onChange={handleChange}
              placeholder="Products you carry, key brands, store hours..."
              className="talaro-input resize-y"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="talaro-accent-action w-full sm:w-auto px-8 py-3 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} aria-hidden="true" className="animate-spin" />
                <span>Submitting request...</span>
              </>
            ) : (
              <>
                <Send size={15} aria-hidden="true" />
                <span>Submit Seller Application</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
