import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";

import { cn } from "@/lib/utils";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const toastWidthClasses =
  "group-[.an-sonner-toaster]:!w-fit group-[.an-sonner-toaster]:!min-w-[min(20rem,calc(100vw_-_2rem))] group-[.an-sonner-toaster]:!max-w-[var(--width)] group-[.an-sonner-toaster]:!gap-3 group-[.an-sonner-toaster]:!break-normal";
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
            "group an-sonner-toast group-[.an-sonner-toaster]:bg-card group-[.an-sonner-toaster]:text-foreground group-[.an-sonner-toaster]:border group-[.an-sonner-toaster]:border-border group-[.an-sonner-toaster]:shadow-lg group-[.an-sonner-toaster]:rounded-lg group-[.an-sonner-toaster]:text-[13px] group-[.an-sonner-toaster]:font-medium group-[.an-sonner-toaster]:px-4 group-[.an-sonner-toaster]:py-3",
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
            // guard:allow-raw-color — Mail's existing toast link colors; this change only renames the group class.
            "group-[.an-sonner-toast]:!bg-transparent group-[.an-sonner-toast]:!text-[hsl(210,80%,65%)] group-[.an-sonner-toast]:!text-[13px] group-[.an-sonner-toast]:!font-bold group-[.an-sonner-toast]:!tracking-normal group-[.an-sonner-toast]:!px-0 group-[.an-sonner-toast]:!ms-4 group-[.an-sonner-toast]:hover:!text-[hsl(210,80%,75%)]",
            classNames?.actionButton,
          ),
          cancelButton: cn(
            toastButtonClasses,
            // guard:allow-raw-color — Mail's existing toast link colors; this change only renames the group class.
            "group-[.an-sonner-toast]:!bg-transparent group-[.an-sonner-toast]:!text-[hsl(220,10%,50%)] group-[.an-sonner-toast]:!text-[13px] group-[.an-sonner-toast]:!font-bold group-[.an-sonner-toast]:!tracking-normal group-[.an-sonner-toast]:!px-0 group-[.an-sonner-toast]:!ms-4 group-[.an-sonner-toast]:hover:!text-[hsl(220,10%,70%)]",
            classNames?.cancelButton,
          ),
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
