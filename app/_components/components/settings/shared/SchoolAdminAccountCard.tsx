import { btnClass } from "../../common/ui";
import { Mail, MapPin, Phone, User } from "lucide-react";
import SearchInput from "../../common/SearchInput";
import { CardTitle, Field } from "../SettingsPrimitives";
import { CARD_BODY_CLASS, CARD_CLASS, CARD_HEADER_CLASS, type CommonSettingsProps } from "../portalSettingsTypes";

export function SchoolAdminAccountCard({
  form,
  setForm,
  fileInputRef,
  handleUploadAvatar,
  uploading,
}: {
  form: CommonSettingsProps["form"];
  setForm: CommonSettingsProps["setForm"];
  fileInputRef?: CommonSettingsProps["fileInputRef"];
  handleUploadAvatar?: CommonSettingsProps["handleUploadAvatar"];
  uploading?: CommonSettingsProps["uploading"];
}) {
  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle icon={<User className="text-primary" size={22} />} title="Account" subtitle="Update your personal details" />
      </div>
      <div className={CARD_BODY_CLASS}>
        <div className="flex items-center gap-4">
          <div className="relative">
            {form.photoUrl ? (
              <img
                src={form.photoUrl}
                alt={form.name || "Admin"}
                className="h-16 w-16 rounded-2xl object-cover ring-1 ring-line"
                key={form.photoUrl}
              />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-xl font-semibold text-primary" aria-hidden>
                {(form.name || "A")
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase())
                  .join("")}
              </span>
            )}
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-overlay">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-primary" />
              </div>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-fg">Profile photo</p>
            <p className="text-xs text-fg-subtle">JPG, PNG or GIF, up to 2 MB</p>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
            <button
              type="button"
              onClick={() => fileInputRef?.current?.click()}
              disabled={uploading}
              className={`${btnClass("secondary", "sm")} mt-2`}
            >
              {uploading ? "Uploading…" : form.photoUrl ? "Change photo" : "Upload photo"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field label="Full Name">
            <SearchInput value={form.name} onChange={(v) => setForm((p) => ({ ...p, name: v }))} icon={User} variant="glass" className="mt-2" />
          </Field>
          <Field label="Email Address">
            <SearchInput value={form.email} icon={Mail} variant="glass" className="mt-2" disabled />
          </Field>
          <Field label="Phone Number">
            <SearchInput value={form.mobile} onChange={(v) => setForm((p) => ({ ...p, mobile: v }))} icon={Phone} variant="glass" className="mt-2" />
          </Field>
          <Field label="Address">
            <SearchInput value={form.address || ""} onChange={(v) => setForm((p) => ({ ...p, address: v }))} icon={MapPin} variant="glass" className="mt-2" />
          </Field>
        </div>
      </div>
    </div>
  );
}
