import type { IconType } from "react-icons";
import {
  RiBugLine,
  RiCodeBoxLine,
  RiCodeSSlashFill,
  RiLayout4Line,
  RiMagicFill,
  RiPlugLine,
  RiRocketLine,
  RiRouteLine,
  RiSearchEyeLine,
  RiSmartphoneLine,
  RiSpeedUpLine,
} from "react-icons/ri";
import type { ProcessIcon, ServiceIcon } from "@/types";

/** Icons selectable for services; `label` is shown in the admin picker. */
export const SERVICE_ICONS: Record<ServiceIcon, { icon: IconType; label: string }> = {
  code: { icon: RiCodeSSlashFill, label: "Code" },
  responsive: { icon: RiSmartphoneLine, label: "Responsive" },
  layout: { icon: RiLayout4Line, label: "Layout" },
  api: { icon: RiPlugLine, label: "API" },
  speed: { icon: RiSpeedUpLine, label: "Speed" },
  motion: { icon: RiMagicFill, label: "Animation" },
};

/** Icons selectable for workflow steps. */
export const PROCESS_ICONS: Record<ProcessIcon, { icon: IconType; label: string }> = {
  discover: { icon: RiSearchEyeLine, label: "Research" },
  plan: { icon: RiRouteLine, label: "Plan" },
  build: { icon: RiCodeBoxLine, label: "Development" },
  test: { icon: RiBugLine, label: "Tests" },
  launch: { icon: RiRocketLine, label: "Launch" },
};
