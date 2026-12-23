# zuzal

zuzal generates the one-time login codes used for two-factor sign-in (TOTP, and the counter-based HOTP) from your shared secret, the same job a phone authenticator app does.

## Try it with the RFC test key

`sample-uris.txt` holds the key published in RFC 4226 and RFC 6238, so the output can be checked against the documents. At Unix time 59 with eight digits, the RFC expects 94287082:

```console
$ node otpgen.mjs -f sample-uris.txt --time 59 --digits 8
```

```text
94287082  1s left  Example:demo
```

The HOTP code for counter 0:

```console
$ node otpgen.mjs -f sample-uris.txt --counter 0
755224  counter 0  Example:demo
```

Leave out `--time` for the current code. The middle column says how long it stays valid.

## Feeding it a secret

There are three ways in, checked in this order: `-f FILE`, the `OTP_SECRET` environment variable, then standard input. There is deliberately no option that takes the secret as an argument, because arguments are visible in the process list and in shell history.

Each line may be a bare base32 string (spaces and hyphens are fine) or a full `otpauth://` URI, the text inside an enrolment QR code. A URI supplies its own digits, period, algorithm, counter and label. Lines starting with `#` are skipped, and one code is printed per remaining line.

A long-lived secret is as sensitive as a password, and keeping it on the same machine as your password removes much of the point of a second factor. If you store it in a file, restrict the permissions (`chmod 600`). This tool does not encrypt anything.

## Flags

- `-f, --file PATH`: read secrets from a file
- `--digits 6|7|8`: code length, default 6
- `--period N`: seconds per TOTP step, default 30
- `--algorithm sha1|sha256|sha512`: default sha1
- `--counter N`: produce an HOTP code for that counter
- `--time N`: use this Unix time in place of the clock

A flag overrides what a URI says.

## Things to know

The HOTP counter is not stored or advanced; you track it yourself. TOTP depends on your clock, so if a site rejects every code, check that the time is synchronised. Vendor-specific schemes with their own alphabets are not supported, and QR images are not decoded.

Errors exit with status 1, for instance `otpgen: secret is not valid base32`. Node 20+, built-in modules only.

## When a site rejects the code

Check the time first, then the parameters. Most services use SHA-1, six digits and 30 seconds, which are the defaults, but the URI from enrolment states otherwise when it differs, so prefer pasting the whole URI over the bare secret. If only a few seconds remain, wait for the next code instead of racing the server. A secret typed by hand often has a mistake: base32 uses the digits 2 to 7 only, so 0, 1, 8 and 9 are never valid, and `O` and `I` are letters.

With several lines in a file, every code is printed at once with its label, which makes it easy to pick the right account. A bare secret has no label, so the URI form is the better choice when you keep more than one.
