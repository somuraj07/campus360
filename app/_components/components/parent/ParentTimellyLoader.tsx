"use client";

import TimellyLoader from "../common/TimellyLoader";
import { PARENT_LOADER_PRESETS, type ParentLoaderPresetKey } from "./parentLoaderPresets";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";

type Props = {
  preset: ParentLoaderPresetKey;
  compact?: boolean;
  bare?: boolean;
  className?: string;
};

export default function ParentTimellyLoader({ preset, compact, bare, className }: Props) {
  const cfg = PARENT_LOADER_PRESETS[preset];
  const { t } = useParentT();
  // Loader copy is translated under `loader.<preset>.title` / `.steps` ("a|b|c"); presets without keys stay English.
  const titleKey = `loader.${preset}.title` as MsgKey;
  const stepsKey = `loader.${preset}.steps` as MsgKey;
  const hasKey = t(titleKey) !== titleKey;
  const title = hasKey ? t(titleKey) : cfg.title;
  const steps = hasKey ? t(stepsKey).split("|") : [...cfg.steps];
  return (
    <TimellyLoader
      title={title}
      steps={steps}
      ariaLabel={title}
      compact={compact}
      bare={bare}
      className={className}
    />
  );
}
