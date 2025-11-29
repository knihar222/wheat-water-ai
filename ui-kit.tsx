import React from "react";

const baseFont =
  "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

export const appStyle: React.CSSProperties = {
  fontFamily: baseFont,
};

export const Button = (
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "solid" | "outline";
  }
) => {
  const { variant = "solid", className = "", disabled, children, ...rest } =
    props;

  const base =
    "inline-flex items-center justify-center font-semibold focus:outline-none";
  const solid = "btn-primary";
  const outline = "btn-outline";
  const disabledCls = disabled ? "opacity-60 cursor-not-allowed" : "";

  const style = variant === "solid" ? solid : outline;

  return (
    <button
      {...rest}
      disabled={disabled}
      className={`${base} ${style} ${disabledCls} ${className}`}
    >
      {children}
    </button>
  );
};

export const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => {
  const { className = "", ...rest } = props;
  return <input {...rest} className={`input-base ${className}`} />;
};

export const Card = (props: React.HTMLAttributes<HTMLDivElement>) => {
  const { className = "", children, ...rest } = props;
  return (
    <div {...rest} className={`card ${className}`}>
      {children}
    </div>
  );
};

// Select family
export const Select = ({
  value,
  onValueChange,
  children,
}: {
  value: string;
  onValueChange: (val: string) => void;
  children: React.ReactNode;
}) => (
  <select
    value={value}
    onChange={(e) => onValueChange(e.target.value)}
    className="select-base"
  >
    {children}
  </select>
);

export const SelectTrigger = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
);
export const SelectContent = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
);
export const SelectItem = ({
  value,
  children,
}: {
  value: string;
  children: React.ReactNode;
}) => <option value={value}>{children}</option>;
export const SelectValue = () => null;
