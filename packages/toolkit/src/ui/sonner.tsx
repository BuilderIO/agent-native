import { useTheme } from "next-themes";
import { toast as sonnerToast, Toaster as Sonner } from "sonner";

import { cn } from "../utils.js";

type ToasterProps = React.ComponentProps<typeof Sonner>;

// Not `toast`/`toaster`: the design system's toast part styles `.toast`
// globally, and on a sonner toast that collapses it to its padding.

const toastWidthClasses =
  "group-[.an-sonner-toaster]:!w-[var(--width)] group-[.an-sonner-toaster]:!min-w-[min(20rem,calc(100vw_-_2rem))] group-[.an-sonner-toaster]:!max-w-[var(--width)] group-[.an-sonner-toaster]:!gap-3 group-[.an-sonner-toaster]:!break-normal";
const toastContentClasses =
  "group-[.an-sonner-toast]:!min-w-0 group-[.an-sonner-toast]:!flex-1 group-[.an-sonner-toast]:!basis-auto group-[.an-sonner-toast]:break-words";
const toastButtonClasses =
  "group-[.an-sonner-toast]:!shrink-0 group-[.an-sonner-toast]:!whitespace-nowrap";

const Toaster = ({ className, toastOptions, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();
  const classNames = toastOptions?.classNames;

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className={cn(
        "an-sonner-toaster group [--width:min(36rem,calc(100vw_-_2rem))]",
        className,
      )}
      toastOptions={{
        ...toastOptions,
        classNames: {
          ...classNames,
          toast: cn(
            toastWidthClasses,
            "group an-sonner-toast group-[.an-sonner-toaster]:bg-background group-[.an-sonner-toaster]:text-foreground group-[.an-sonner-toaster]:border-border group-[.an-sonner-toaster]:shadow-lg",
            classNames?.toast,
          ),
          title: cn("group-[.an-sonner-toast]:break-words", classNames?.title),
          description: cn(
            "group-[.an-sonner-toast]:break-words group-[.an-sonner-toast]:text-muted-foreground",
            classNames?.description,
          ),
          content: cn(toastContentClasses, classNames?.content),
          actionButton: cn(
            toastButtonClasses,
            "group-[.an-sonner-toast]:bg-primary group-[.an-sonner-toast]:text-primary-foreground",
            classNames?.actionButton,
          ),
          cancelButton: cn(
            toastButtonClasses,
            "group-[.an-sonner-toast]:bg-muted group-[.an-sonner-toast]:text-muted-foreground",
            classNames?.cancelButton,
          ),
        },
      }}
      {...props}
    />
  );
};

export { Toaster, sonnerToast };
