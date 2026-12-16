export const authTouchTargetStyles = `<style>
@media (pointer: coarse), (max-width: 767px) {
  .locale-trigger {
    width: 44px;
    height: 44px;
  }
  button[type="submit"],
  .btn-primary,
  .btn-secondary,
  .btn-google,
  .btn-identity-sso {
    min-height: 44px;
  }
  .legal-note a,
  .link-button,
  .local-dev-help,
  .local-dev-full-options {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .local-dev-help {
    width: 44px;
    height: 44px;
    margin: 0;
  }
}
</style>`;
