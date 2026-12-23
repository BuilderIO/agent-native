import { Checkbox } from "../../ui/base-ui/checkbox";

export interface WeekdayChoiceProps {
  label: string;
  abbreviation: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** One independently selectable day. The calendar supplies locale, order and selection. */
export function WeekdayChoice({
  label,
  abbreviation,
  ...props
}: WeekdayChoiceProps) {
  return (
    <Checkbox
      {...props}
      aria-label={label}
      className="house-weekday-choice"
      nativeButton
      render={<button type="button" />}
    >
      <span aria-hidden="true">{abbreviation}</span>
    </Checkbox>
  );
}
