import type { CSSProperties, ReactNode } from "react";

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

export function DoctorFrame({ children }: { children?: ReactNode }) {
  return (
    <div className="portrait">
      <div className="doctor-stage">
        {children ?? <img src="/doctor.webp" alt="Temporary doctor portrait" />}
      </div>
      <b>12</b>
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
      {children ?? <img src="/patient.webp" alt="Temporary patient portrait" />}
      {reaction && <div className="reaction">{reaction}</div>}
      {message && (
        <div className="bubble" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
