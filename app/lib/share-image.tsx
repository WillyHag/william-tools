import { ImageResponse } from "next/og";

export function shareImage(title: string, label: string, domain: string) {
  const size = title.length > 75 ? 49 : title.length > 48 ? 59 : 76;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "54px 64px", background: "#F8F4E7", color: "#203E32", fontFamily: "Arial, sans-serif", borderRight: "24px solid #984029" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 700, letterSpacing: -4 }}>wh<span style={{ color: "#984029" }}>·</span></div>
        <div style={{ fontSize: 17, color: "#506151", letterSpacing: 2 }}>{label.toUpperCase()}</div>
      </div>
      <div style={{ display: "flex", maxWidth: 1000, fontSize: size, fontWeight: 600, lineHeight: 1.08, letterSpacing: -2 }}>{title}</div>
      <div style={{ display: "flex", borderTop: "2px solid #984029", paddingTop: 18, fontSize: 19, color: "#506151" }}>{domain}</div>
    </div>,
    { width: 1200, height: 630 },
  );
}
