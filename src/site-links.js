import partners from "./partners/companies.json" with { type: "json" };

/** The site's menu and footer. Every page, including the guides, uses these. */
export const NAV = [
  ["Home", "/home"],
  ["Products", "/products"],
  ["Stablecoin FX", "/fx"],
  ["Developers", "/developers"],
  ["Guides", "/guides"],
  ["Cards", "/cards"],
  ["Providers", "/ecosystem"],
  ["Blueprints", "/blueprint"],
  ["Proof", "/proof"],
  ["Build with us", "/contact"],
];

export const FOOTER = [
  [
    "Product",
    [
      ["Products", "/products"],
      ["Stablecoin FX", "/fx"],
      ["Netting calculator", "/fx/check"],
      ["Cards", "/cards"],
      ["Sandbox", "/sandbox"],
    ],
  ],
  [
    "Build",
    [
      ["Guides", "/guides"],
      ["Developers", "/developers"],
      ["Blueprints", "/blueprint"],
      ["Providers", "/ecosystem"],
      ["API file", "/openapi.yaml"],
    ],
  ],
  [
    "Project",
    [
      ["GitHub", "https://github.com/Josh-Gi3r/blueballs"],
      ["Proof", "/proof"],
      ...(partners.length ? [["Partners", "/partners"]] : []),
      ["Build with us", "/contact"],
      [
        "Report a vulnerability",
        "https://github.com/Josh-Gi3r/blueballs/security/advisories/new",
      ],
    ],
  ],
];
