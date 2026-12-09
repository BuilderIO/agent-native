# @agent-native/pinpoint

## 0.1.130

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.129

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.128

### Patch Changes

- Release all public npm packages with a patch version bump.
- 605687b: Requires zod ^4.6.7, which builds schemas about 2.5x faster at server startup. Provider tool schemas still send tuples open (zod 4.6 closes them with `items: false` and `maxItems`), and action input errors still name the field that failed inside a union, which zod 4.6 otherwise reports as "Invalid input". `flattenUnionIssues` is exported from `@agent-native/core/action` for apps that report zod issues themselves.

## 0.1.127

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.126

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.125

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.124

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.123

### Patch Changes

- Release all public npm packages with a patch version bump.
- d70dc40: Switch workspace and `agent-native typecheck` CLI typechecking to native `tsgo` when available, falling back to `tsc`.
- 52757ad: Upgrade Vitest and `@vitest/*` packages to `5.1.2` and align workspace packages onto the pnpm catalog.

## 0.1.122

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.121

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.120

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.119

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.118

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.117

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.116

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.115

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.114

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.113

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.112

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.111

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.110

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.109

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.108

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.107

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.106

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.105

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.104

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.103

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.102

### Patch Changes

- Release all public npm packages with a patch version bump.
- 2e8f454: Compile with `noImplicitOverride` and `noFallthroughCasesInSwitch`, and, where the code already passes them, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. Optional fields that legitimately hold `undefined` are now typed `T | undefined`. No runtime behavior changes.

## 0.1.101

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.100

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.99

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.98

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.97

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.96

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.95

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.94

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.93

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.92

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.91

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.90

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.89

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.88

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.87

### Patch Changes

- Release all public npm packages with a patch version bump.
- 0cfbd4d: Include the MIT license text in the published package.

## 0.1.86

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.85

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.84

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.83

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.82

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.81

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.80

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.79

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.78

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.77

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.76

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.75

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.74

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.73

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.72

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.71

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.70

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.69

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.68

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.67

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.66

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.65

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.64

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.63

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.62

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.61

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.60

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.59

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.58

### Patch Changes

- Release all public npm packages with a patch version bump.
- ed3801e: Remove nonessential source comments.

## 0.1.57

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.56

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.55

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.54

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.53

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.52

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.51

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.50

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.49

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.48

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.47

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.46

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.45

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.44

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.43

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.42

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.41

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.40

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.39

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.38

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.37

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.36

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.35

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.34

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.33

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.32

### Patch Changes

- Release all public npm packages with a patch version bump.

## 0.1.31

### Patch Changes

- Release all public npm packages with a patch version bump.
- 4776e61: Reduce CI lint warnings with safer type narrowing, callback binding, and explicit async intent.

For the full list of releases, see the [changelog archive](./changelog/archive/CHANGELOG.md).
