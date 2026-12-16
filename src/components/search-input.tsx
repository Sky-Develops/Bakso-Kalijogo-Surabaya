"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type SearchInputProps = React.ComponentProps<"input"> & {
  wrapperClassName?: string;
  iconClassName?: string;
};

export function SearchInput({
  className,
  wrapperClassName,
  iconClassName,
  type = "search",
  ...props
}: SearchInputProps) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <Search
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground",
          iconClassName
        )}
      />
      <Input
        type={type}
        className={cn("h-10 pl-9", className)}
        {...props}
      />
    </div>
  );
}
