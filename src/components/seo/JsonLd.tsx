"use client";

import { useEffect, useRef } from "react";

interface JsonLdProps {
  id?: string;
  data: Record<string, unknown>;
}

export function JsonLd({
  id = "schema-professional-service",
  data,
}: JsonLdProps) {
  const scriptRef = useRef<HTMLScriptElement | null>(null);

  useEffect(() => {
    if (!scriptRef.current) return;
    scriptRef.current.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
  }, [data]);

  return <script ref={scriptRef} id={id} type="application/ld+json" />;
}
