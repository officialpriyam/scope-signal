import { useEffect, useId, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";

type Decision = {
  title: string;
  detail: string;
  action: string;
  accept: () => void;
};

function Confirmation({
  decision,
  close,
}: {
  decision: Decision;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  function dismiss() {
    ref.current?.close();
    close();
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={id + "-detail"}
      className="confirmPanel"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="confirmIcon">
        <TriangleAlert aria-hidden="true" />
      </div>
      <h2 id={id}>{decision.title}</h2>
      <p id={id + "-detail"}>{decision.detail}</p>
      <div>
        <button type="button" onClick={dismiss}>
          Cancel
        </button>
        <button
          type="button"
          className="confirmAction"
          onClick={() => {
            dismiss();
            decision.accept();
          }}
        >
          {decision.action}
        </button>
      </div>
    </dialog>
  );
}

export function useConfirmation() {
  const [decision, ask] = useState<Decision | null>(null);
  return [
    ask,
    decision && <Confirmation decision={decision} close={() => ask(null)} />,
  ] as const;
}
