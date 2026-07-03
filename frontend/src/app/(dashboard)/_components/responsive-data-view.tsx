import type { ReactNode } from "react";

interface ResponsiveDataViewProps {
  desktop: ReactNode;
  mobile: ReactNode;
}

export default function ResponsiveDataView({ desktop, mobile }: ResponsiveDataViewProps) {
  return (
    <>
      <div className="lg:hidden">{mobile}</div>
      <div className="hidden lg:block">{desktop}</div>
    </>
  );
}
