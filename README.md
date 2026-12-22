# StaticBox Staging Check Buildkite Plugin

After a Buildkite deployment step succeeds, open its staging page in hosted Chrome and confirm that the expected release text is visible. A failed check fails the job.

## Example

Try the example with Node.js 22 or later on the agent. Open [StaticBox pipeline setup](https://staticbox.co/staging?ref=buildkite_plugin#pipeline), choose **Open pipeline setup**, then **Create pipeline key**. Add your email in the box to keep it for the free seven-day trial. After that, it's $5 per month per browser. Set the key as `STATICBOX_API_KEY` from your Buildkite secrets or an agent environment hook.

```yaml
steps:
  - label: "Check the staging release"
    command: "true"
    plugins:
      - staticbox-co/staticbox-staging-check#v1.0.0:
          allowed-host: staticbox.co
          page-url: https://staticbox.co/staging/demo
          expected-text: "Staging example"
```

To check your deployment, add the plugin to your deployment command step and set the three fields for a staging page you operate. You can also use a separate check step that depends on the deployment step.

## Configuration

- `allowed-host` is the exact hostname of your staging site.
- `page-url` is the HTTPS address on that hostname.
- `expected-text` is a case-sensitive release marker in the first 50,000 characters of visible page text.

The check requires a successful page response and a final URL on the configured host. The Buildkite log shows the result and HTTP status.

## Development

Run the tests with `node --test`.
