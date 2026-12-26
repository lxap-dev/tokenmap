# tokenmap

**What is eating your context window?**

▶ **[Watch the 30-second video](https://youtube.com/shorts/Z5uMwof1iPo)**

![tokenmap showing vuejs/core as a map of its folders](site/preview.png)

**[Open tokenmap in your browser](https://lxap-dev.github.io/tokenmap/)**, nothing to install.

Enter a GitHub repo or choose a folder. Every file is drawn as large as the tokens it costs, and you see at once whether it fits into a 200K or a 1M context window. Click a folder to look inside. Lockfiles and generated files are left out until you switch them on.

You can link to a map: `https://lxap-dev.github.io/tokenmap/?repo=owner/name`

## How exact is it?

The numbers are estimates from file sizes, so that one request is enough for a whole repo. I compared them with a real tokenizer (o200k) on eight repos, without generated files, up to 900 files each:

| Repo | Estimate is off by |
| :-- | --: |
| vuejs/core | -1 % |
| expressjs/express | -1 % |
| square/okhttp | -1 % |
| psf/requests | +3 % |
| BurntSushi/ripgrep | -5 % |
| gin-gonic/gin | -8 % |
| pallets/flask | +12 % |
| sharkdp/bat | -38 % |

bat is full of test files with color codes, which cost far more tokens than normal code. Text in languages such as Chinese is off as well. Other models use other tokenizers, so treat the numbers as a guide.

## Good to know

- GitHub allows 60 requests per hour from one address. One map needs one request.
- Only public repos work by name. For private ones choose the folder on your computer; it is not uploaded.

## Run it yourself

There is no build step and there are no dependencies. Serve the `site` folder with any web server, for example:

```sh
npx http-server site
```

Tests: `npm test` (Node.js 22 or newer).

[MIT](LICENSE) · made by [Lxap](https://github.com/lxap-dev)
