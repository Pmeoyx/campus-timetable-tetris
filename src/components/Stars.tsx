interface StarsProps {
  value: number;
  onChange?: (value: number) => void;
  size?: "sm" | "md" | "lg";
  readOnly?: boolean;
}

export function Stars({ value, onChange, size = "md", readOnly }: StarsProps) {
  const stars = [1, 2, 3, 4, 5];
  return (
    <div className={`stars stars-${size}`} role={readOnly ? undefined : "radiogroup"}>
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          className={`star ${star <= Math.round(value) ? "star-on" : ""}`}
          onClick={() => !readOnly && onChange?.(star)}
          disabled={readOnly}
          aria-label={`${star} 星`}
        >
          ★
        </button>
      ))}
      <span className="stars-value">{value > 0 ? value.toFixed(1) : "—"}</span>
    </div>
  );
}
