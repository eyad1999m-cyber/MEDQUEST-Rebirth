import type { CSSProperties, ReactNode } from "react";
import { tr } from "./i18n";

export const backgrounds = {
  campus: { image: "/campus.webp", position: "center 53%", mobile: "75% top" },
};
export function bannerStyle(id: keyof typeof backgrounds): CSSProperties {
  const scene = backgrounds[id];
  return {
    "--scene": 'url("' + scene.image + '")',
    "--scene-position": scene.position,
    "--scene-mobile": scene.mobile,
  } as CSSProperties;
}

export function DoctorFrame({ children, badge }: { children?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="portrait">
      <div className="doctor-stage">
        {children ?? <img decoding="async" src="/doctor.webp" alt={tr("Temporary doctor portrait")} />}
      </div>
      {badge !== undefined && <b>{badge}</b>}
    </div>
  );
}

export function PatientScene({
  children,
  reaction,
  message,
}: {
  children?: ReactNode;
  reaction?: ReactNode;
  message?: string;
}) {
  return (
    <div className={children ? "bed-stage" : "headshot"}>
      {children ?? <img decoding="async" src="/patient.webp" alt={tr("Temporary patient portrait")} />}
      {reaction && <div className="reaction">{reaction}</div>}
      {message && (
        <div className="bubble" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
