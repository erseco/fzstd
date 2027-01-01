# 0.2.0 (unreleased)

- Integrate dictionary support (formatted and raw), including streaming, with independent dictionary history.
- Decode frames beyond the 256 MiB compressed-position limit and large backreference offsets correctly.
- Reject sequences that would extend beyond the block output.
- Decode concatenated frames into a caller-provided output buffer, including with a dictionary.
- Make the length tables and initial repeat offsets independent of CPU byte order.
- Add native-reference differential tests, browser and runtime compatibility checks, benchmarks, and manual npm publication workflow.
- Prepare the scoped package `@erseco/fzstd`. The original API and MIT license are retained.

See the README for links and contributor attribution.

# 0.1.1
- Fixed bugs with streaming API
- Minor code quality improvements
# 0.1.0
- Stable release
- Fixed TypeScript typings for ESM projects
