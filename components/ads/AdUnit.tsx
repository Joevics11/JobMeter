"use client";

interface AdUnitProps {
  slot?: string;
  format?: string;
  layout?: string;
  layoutKey?: string;
  style?: React.CSSProperties;
  className?: string;
}

// AdSense removed — renders nothing. Kept so existing <AdUnit /> imports still compile.
export default function AdUnit(_props: AdUnitProps) {
  return null;
}
