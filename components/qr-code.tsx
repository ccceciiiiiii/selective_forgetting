"use client";

import { QRCodeSVG } from "qrcode.react";

export function QrCode({ value }: { value: string }) {
  return (
    <QRCodeSVG
      bgColor="#ffffff"
      className="qr-code"
      fgColor="#000000"
      includeMargin
      level="M"
      role="img"
      title={`QR code for ${value}`}
      value={value}
    />
  );
}
