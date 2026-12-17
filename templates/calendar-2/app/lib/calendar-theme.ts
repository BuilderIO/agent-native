export function calendarThemeMode(
  _search: string,
  _family?: string | null,
): null {
  return null;
}

export function getCalendarThemeInitScript() {
  return 'document.documentElement.dataset.themeFamily = "agent-native"';
}
