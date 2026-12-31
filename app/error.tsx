"use client";
import { Status } from "./status";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Status code={500} retry={reset} />;
}
