import type { AlfredUI } from 'alfred-ui-types';
import { chatList } from './components/chat-list.ts';

export const ui = {
  "log": {
    "level": "info",
    "internal": true
  },
  "iconpath": "../icon.png",
  "variablesconfig": {
    "api_key": {
      "src": "variable",
      "scriptenv": true
    },
    "model_id": {
      "src": "variable",
      "scriptenv": true
    },
    "max_context": {
      "src": "variable",
      "scriptenv": true
    },
    "timeout_seconds": {
      "src": "variable",
      "scriptenv": true
    },
    "api_endpoint": {
      "src": "variable",
      "scriptenv": true
    },
    "stop_streaming": {
      "default": "0",
      "scriptenv": true
    }
  },
  "variables": {
    "current_chat_file": null,
    "new_chat": [
      {
        "type": "json",
        "src": {
          "variables": {
            "current_chat_file": null
          },
          "update": {
            "ids": {
              "chatArea": {
                "text": "",
                "behaviour": {
                  "mode": "replace"
                }
              },
              "promptField": {
                "focus": true
              }
            }
          }
        }
      },
      {
        "type": "function",
        "src": "chatList",
        "args": "selectnone"
      }
    ],
    "submit_prompt": [{
      "type": "script",
      "src": "scripts/cli.mjs",
      "args": [
        "chat",
        "submit",
        "--",
        "{var:current_chat_file}",
        "{value:promptField.text}"
      ]
    }, {
      "type": "json",
      "src": "{var:submission_followup}"
    }],
    "stream_id": null
  },
  "pulse": {
    "interval": 0,
    "intervalmode": "delay",
    "src": "scripts/cli.mjs",
    "args": [
      "chat",
      "poll",
      "{var:current_chat_file}",
      "{var:stream_id}"
    ]
  },
  "window": {
    "title": "Brain Outsourcing",
    "titlevisibility": false,
    "titlebarappearstransparent": true,
    "fullsizecontentview": true,
    "blur": true,
    "toolbar": {
      "type": "unified"
    },
    "size": {
      "width": 800,
      "height": 600
    },
    "root": {
      "type": "view",
      "layout": "border",
      "components": [
        {
          "constraints": {
            "region": "left",
            "size": {
              "width": 256
            }
          },
          "type": "view",
          "layout": "border",
          "components": [
            {
              "constraints": {
                "region": "top",
                "position": "right",
                "insets": {
                  "top": 2
                }
              },
              "type": "view",
              "layout": "inline",
              "padding": 8,
              "spacing": 8,
              "components": [
                {
                  "constraints": {
                    "size": 32
                  },
                  "id": "newChatButton",
                  "type": "button",
                  "image": {
                    "type": "symbol",
                    "src": "plus"
                  },
                  "font": {
                    "size": 16
                  },
                  "bordershape": "circle",
                  "effect": "glass",
                  "shortcut": "⌘N",
                  "tooltip": "New Chat ⌘N",
                  "events": [
                    {
                      "triggers": "actioned",
                      "action": "{var:new_chat}"
                    }
                  ]
                },
                {
                  "constraints": {
                    "size": 32
                  },
                  "id": "deleteAllButton",
                  "type": "button",
                  "image": {
                    "type": "symbol",
                    "src": "flame"
                  },
                  "font": {
                    "size": 16
                  },
                  "bordershape": "circle",
                  "effect": "glass",
                  "shortcut": "⌘⇧⌫",
                  "tooltip": "Delete All Chats ⌘⇧⌫",
                  "events": [
                    {
                      "triggers": "actioned",
                      "confirm": {
                        "message": "Delete All Chats?",
                        "informativetext": "They will be sent to the trash.",
                        "confirmbuttontext": "Delete"
                      },
                      "action": [
                        {
                          "type": "script",
                          "src": "/usr/bin/trash",
                          "args": "{const:alfred_workflow_data}"
                        },
                        {
                          "type": "json",
                          "src": {
                            "update": {
                              "ids": {
                                "chatList": {
                                  "data": {
                                    "src": []
                                  }
                                }
                              }
                            }
                          }
                        },
                        "{var:new_chat}"
                      ]
                    }
                  ]
                }
              ]
            },
            {
              "constraints": {
                "region": "centre"
              },
              "type": "view",
              "layout": "stack",
              "padding": 8,
              "components": [
                chatList
              ]
            }
          ]
        },
        {
          "constraints": {
            "region": "centre"
          },
          "type": "view",
          "layout": "border",
          "background": {
            "light": "#ffffff77",
            "dark": "#00000077"
          },
          "padding": 16,
          "spacing": 8,
          "components": [
            {
              "constraints": {
                "region": "centre"
              },
              "id": "chatArea",
              "type": "markdownarea",
              "background": null,
              "autoadjustcontentinsets": false
            },
            {
              "constraints": {
                "region": "bottom",
                "size": {
                  "height": 82
                }
              },
              "type": "view",
              "layout": "border",
              "padding": 8,
              "spacing": 8,
              "background": "#00000033",
              "cornerradius": 8,
              "components": [
                {
                  "constraints": {
                    "region": "centre"
                  },
                  "id": "promptField",
                  "type": "textfield",
                  "placeholder": "Ask something",
                  "multiline": true,
                  "linebreak": "wrap",
                  "bordered": false,
                  "background": null,
                  "focus": true,
                  "focusring": false,
                  "font": {
                    "size": 16
                  },
                  "events": [
                    {
                      "triggers": "actioned",
                      "action": "{var:submit_prompt}"
                    }
                  ]
                },
                {
                  "constraints": {
                    "region": "right",
                    "position": "bottom"
                  },
                  "id": "submitPromptButton",
                  "type": "button",
                  "bordered": false,
                  "font": {
                    "size": 16
                  },
                  "image": {
                    "type": "symbol",
                    "src": "arrow.up.circle.fill"
                  },
                  "events": [
                    {
                      "triggers": "actioned",
                      "action": "{var:submit_prompt}"
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  }
} as const satisfies AlfredUI;
