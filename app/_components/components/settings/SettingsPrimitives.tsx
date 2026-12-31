"use client";

import type { ReactNode } from "react";
import { LABEL_CLASS } from "./portalSettingsTypes";

type CardTitleProps = {
  icon: ReactNode;
  title: string;
  subtitle: string;
  wrapperClassName?: string;
  iconContainerClassName?: string;
  titleClassName?: string;
  subtitleClassName?: string;
};

type FieldProps = {
  label: string;
  className?: string;
  labelClassName?: string;
  children: ReactNode;
};

export function CardTitle({
  icon,
  title,
  subtitle,
  wrapperClassName,
  iconContainerClassName,
  titleClassName,
  subtitleClassName,
}: CardTitleProps) {
  return (
    <div className={["flex items-start gap-3", wrapperClassName || ""].join(" ")}>
      <span
        className={[
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&>svg]:h-4 [&>svg]:w-4",
          iconContainerClassName || "",
        ].join(" ")}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className={["flex items-center gap-2 text-[15px] font-semibold text-fg", titleClassName || ""].join(" ")}>{title}</h2>
        <p className={["mt-0.5 text-xs text-fg-subtle", subtitleClassName || ""].join(" ")}>{subtitle}</p>
      </div>
    </div>
  );
}

export function Field({ label, className = "", labelClassName = "", children }: FieldProps) {
  return (
    <div className={className}>
      <p className={[LABEL_CLASS, labelClassName].join(" ")}>{label}</p>
      {children}
    </div>
  );
}
