"use client";

import { Lock, Mail, MapPin, Phone, User, Users } from "lucide-react";
import SearchInput from "../common/SearchInput";
import { InitialsAvatar } from "../common/ui";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { CardTitle, Field } from "./SettingsPrimitives";
import {
  CARD_BODY_CLASS,
  CARD_CLASS,
  CARD_HEADER_CLASS,
  CommonSettingsProps,
} from "./portalSettingsTypes";

export default function ParentSettingsView({
  form,
  setForm,
  passwords,
  setPasswords,
  fileInputRef,
  handleUploadAvatar,
  uploading,
}: CommonSettingsProps) {
  return (
    <div className="space-y-6">
      <ParentAccountCard 
        form={form} 
        setForm={setForm}
        fileInputRef={fileInputRef}
        handleUploadAvatar={handleUploadAvatar}
        uploading={uploading}
      />
      <ParentDetailsCard form={form} setForm={setForm} />
      <ParentPasswordCard passwords={passwords} setPasswords={setPasswords} />
    </div>
  );
}

function ParentAccountCard({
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
  const { t } = useParentT();
  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle icon={<User className="text-primary" size={22} />} title={t("set.account")} subtitle={t("set.accountDesc")} />
      </div>
      <div className={CARD_BODY_CLASS}>
        <div className="flex items-center gap-4">
          <div className="relative">
            <span key={form.photoUrl} className="block [&>*]:rounded-2xl">
              <InitialsAvatar name={form.name || t("set.parent")} src={form.photoUrl} size="xl" />
            </span>
            {uploading && (
              <div className="absolute inset-0 bg-overlay rounded-2xl flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-line border-t-primary rounded-full animate-spin" />
              </div>
            )}
          </div>
          <div>
            <h3 className="font-semibold text-fg">{t("set.photo")}</h3>
            <p className="text-sm text-fg-muted">{t("set.photoHint")}</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadAvatar}
            />
            <button 
              type="button" 
              onClick={() => fileInputRef?.current?.click()}
              disabled={uploading}
              className="mt-2 h-10 rounded-lg border border-primary/30 bg-primary/10 px-4 text-sm font-semibold text-primary transition hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50">
              {uploading ? t("hw.uploading") : t("set.changePhoto")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field label={t("profile.f.fullName")}>
            <SearchInput value={form.name} onChange={(v) => setForm((p) => ({ ...p, name: v }))} icon={User} variant="glass" className="mt-2" />
          </Field>
          <Field label={t("profile.f.email")}>
            <SearchInput value={form.email} icon={Mail} variant="glass" className="mt-2" disabled />
          </Field>
          <Field label={t("profile.f.phone")}>
            <SearchInput value={form.mobile} onChange={(v) => setForm((p) => ({ ...p, mobile: v }))} icon={Phone} variant="glass" className="mt-2" />
          </Field>
          <Field label={t("profile.f.address")}>
            <SearchInput value={form.address || ""} onChange={(v) => setForm((p) => ({ ...p, address: v }))} icon={MapPin} variant="glass" className="mt-2" />
          </Field>
        </div>
      </div>
    </div>
  );
}

function ParentDetailsCard({
  form,
  setForm,
}: {
  form: CommonSettingsProps["form"];
  setForm: CommonSettingsProps["setForm"];
}) {
  const { t } = useParentT();
  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle icon={<Users className="text-primary" size={22} />} title={t("set.details")} subtitle={t("set.detailsDesc")} />
      </div>
      <div className={CARD_BODY_CLASS}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Field label={t("set.father")}>
            <SearchInput value={form.fatherName || ""} onChange={(v) => setForm((p) => ({ ...p, fatherName: v }))} icon={User} variant="glass" className="mt-2" />
          </Field>
          <Field label={t("set.mother")}>
            <SearchInput value={form.motherName || ""} onChange={(v) => setForm((p) => ({ ...p, motherName: v }))} icon={User} variant="glass" className="mt-2" />
          </Field>
          <Field label={t("set.occupation")}>
            <SearchInput value={form.occupation || ""} onChange={(v) => setForm((p) => ({ ...p, occupation: v }))} icon={Users} variant="glass" className="mt-2" />
          </Field>
          <Field label={t("set.fatherPhone")}>
            <SearchInput value={form.fatherPhone || ""} onChange={(v) => setForm((p) => ({ ...p, fatherPhone: v }))} icon={Phone} variant="glass" className="mt-2" />
          </Field>
        </div>
      </div>
    </div>
  );
}

function ParentPasswordCard({
  passwords,
  setPasswords,
}: {
  passwords: CommonSettingsProps["passwords"];
  setPasswords: CommonSettingsProps["setPasswords"];
}) {
  const { t } = useParentT();
  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle icon={<Lock className="text-primary" size={22} />} title={t("set.security")} subtitle={t("set.securityDesc")} />
      </div>
      <div className={CARD_BODY_CLASS}>
        <Field label={t("set.pw.current")}>
          <SearchInput value={passwords.currentPassword} onChange={(v) => setPasswords((p) => ({ ...p, currentPassword: v }))} type="password" variant="glass" className="mt-2" />
        </Field>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <Field label={t("set.pw.new")}>
            <SearchInput value={passwords.newPassword} onChange={(v) => setPasswords((p) => ({ ...p, newPassword: v }))} type="password" variant="glass" className="mt-2" />
          </Field>
          <Field label={t("set.pw.confirm")}>
            <SearchInput value={passwords.confirmPassword} onChange={(v) => setPasswords((p) => ({ ...p, confirmPassword: v }))} type="password" variant="glass" className="mt-2" />
          </Field>
        </div>
      </div>
    </div>
  );
}
