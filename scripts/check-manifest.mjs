import { validate } from '@forge/manifest'
const check = await validate()
if (!check.success) {
  console.error(check.errors)
  process.exitCode = 1
} else {
  console.log('Local Forge manifest validation passed.')
}
