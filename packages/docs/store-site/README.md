# Store website rollout

Set `VITE_STORE_SITE=true` in the docs build environment and rebuild to switch both `/` and `/apps` to the Store experience and enable `/apps/store/:slug`. For local development, restart Vite after changing the variable.

Unset the variable or set it to `false` and rebuild to restore the framework homepage and template directory. Store detail URLs then return 404. Existing template URLs remain available in either mode.
