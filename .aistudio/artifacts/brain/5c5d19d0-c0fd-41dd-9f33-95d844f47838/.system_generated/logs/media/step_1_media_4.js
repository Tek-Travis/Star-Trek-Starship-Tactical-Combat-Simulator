// Ship data + FIRING CHARTS A-Y transcribed from the 1986 FASA book (Starship Data and Combat Charts).
// Range 1..24 per chart; value = highest d10 roll that hits (blank/undefined = out of range).
// Note: the book's own text examples (chart W: range 5 -> 1-9, range 10 -> 1-7) are 1 higher than the printed table (1-8, 1-6). Table values are used.
// Constitution matched by 'older Constitution' + earliest date; D-7M still inferred. D-10 omits its 2 secondary KD-5 beams.
window.SHIP_DATA={
 "placeholderCharts": false,
 "ships": {
  "constitution": {
   "name": "Constitution Class Cruiser (FED)",
   "faction": "UFP",
   "ss": 20,
   "tpu": 44,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    2
   ],
   "maxShield": 16,
   "beam": {
    "type": "FH-3",
    "chart": "W",
    "max": 5,
    "mods": [
     [
      1,
      10,
      3
     ],
     [
      11,
      17,
      2
     ],
     [
      18,
      20,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "fs",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    }
   ],
   "img": "constitution.png",
   "missile": {
    "type": "FP-1",
    "chart": "L",
    "arm": 1,
    "dmg": 10
   }
  },
  "reliant": {
   "name": "Reliant Class Research Cruiser (FED)",
   "faction": "UFP",
   "ss": 22,
   "tpu": 48,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    3
   ],
   "maxShield": 14,
   "beam": {
    "type": "FH-10",
    "chart": "W",
    "max": 7,
    "mods": [
     [
      1,
      10,
      3
     ],
     [
      11,
      17,
      2
     ],
     [
      18,
      20,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fs",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 2
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "reliant.png",
   "missile": {
    "type": "FP-4",
    "chart": "S",
    "arm": 1,
    "dmg": 20
   }
  },
  "enterprise": {
   "name": "Enterprise Class Cruiser (FED)",
   "faction": "UFP",
   "ss": 26,
   "tpu": 60,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    4
   ],
   "maxShield": 16,
   "beam": {
    "type": "FH-11",
    "chart": "Y",
    "max": 10,
    "mods": [
     [
      1,
      10,
      3
     ],
     [
      11,
      17,
      2
     ],
     [
      18,
      24,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "fs",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    }
   ],
   "img": "enterprise.png",
   "missile": {
    "type": "FP-4",
    "chart": "S",
    "arm": 1,
    "dmg": 20
   }
  },
  "baker": {
   "name": "Baker Class Destroyer (FED)",
   "faction": "UFP",
   "ss": 15,
   "tpu": 30,
   "mpr": [
    3,
    1
   ],
   "spr": [
    1,
    3
   ],
   "maxShield": 12,
   "beam": {
    "type": "FH-8",
    "chart": "T",
    "max": 5,
    "mods": [
     [
      1,
      10,
      2
     ],
     [
      11,
      18,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "ps",
     "bank": 1
    },
    {
     "arcs": "ps",
     "bank": 1
    },
    {
     "arcs": "ps",
     "bank": 2
    },
    {
     "arcs": "ps",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 3
    },
    {
     "arcs": "f",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    }
   ],
   "img": "baker.png",
   "missile": {
    "type": "FP-2",
    "chart": "H",
    "arm": 1,
    "dmg": 6
   }
  },
  "larson": {
   "name": "Larson Class Destroyer (FED)",
   "faction": "UFP",
   "ss": 16,
   "tpu": 28,
   "mpr": [
    2,
    1
   ],
   "spr": [
    1,
    2
   ],
   "maxShield": 10,
   "beam": {
    "type": "FH-7",
    "chart": "Q",
    "max": 4,
    "mods": [
     [
      1,
      8,
      2
     ],
     [
      9,
      15,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "fs",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    }
   ],
   "img": "larson.png",
   "missile": {
    "type": "FP-2",
    "chart": "H",
    "arm": 1,
    "dmg": 6
   }
  },
  "northampton": {
   "name": "Northampton Class Frigate (FED)",
   "faction": "UFP",
   "ss": 29,
   "tpu": 56,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    3
   ],
   "maxShield": 16,
   "beam": {
    "type": "FH-11",
    "chart": "Y",
    "max": 10,
    "mods": [
     [
      1,
      10,
      3
     ],
     [
      11,
      17,
      2
     ],
     [
      18,
      24,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "pa",
     "bank": 1
    },
    {
     "arcs": "pa",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "sa",
     "bank": 3
    },
    {
     "arcs": "sa",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    }
   ],
   "img": "northampton.png",
   "missile": {
    "type": "FP-6",
    "chart": "O",
    "arm": 1,
    "dmg": 12
   }
  },
  "andor": {
   "name": "Andor Class Cruiser (FED)",
   "faction": "UFP",
   "ss": 22,
   "tpu": 42,
   "mpr": [
    3,
    1
   ],
   "spr": [
    1,
    3
   ],
   "maxShield": 15,
   "beam": {
    "type": "FH-3",
    "chart": "T",
    "max": 8,
    "mods": [
     [
      1,
      5,
      3
     ],
     [
      6,
      12,
      2
     ],
     [
      13,
      18,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "f",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 1
    }
   ],
   "missileMounts": [
    {
     "arcs": "p"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "s"
    },
    {
     "arcs": "a"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "andor.png",
   "missile": {
    "type": "FP-7",
    "chart": "R",
    "arm": 1,
    "dmg": 8
   }
  },
  "chandley": {
   "name": "Chandley Class Frigate (FED)",
   "faction": "UFP",
   "ss": 28,
   "tpu": 56,
   "mpr": [
    3,
    1
   ],
   "spr": [
    1,
    4
   ],
   "maxShield": 16,
   "beam": {
    "type": "FH-11",
    "chart": "Y",
    "max": 10,
    "mods": [
     [
      1,
      10,
      3
     ],
     [
      11,
      17,
      2
     ],
     [
      18,
      24,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "fs",
     "bank": 3
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "a"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "chandley.png",
   "missile": {
    "type": "FP-5",
    "chart": "R",
    "arm": 1,
    "dmg": 16
   }
  },
  "loknar": {
   "name": "Loknar Class Frigate (FED)",
   "faction": "UFP",
   "ss": 24,
   "tpu": 42,
   "mpr": [
    2,
    1
   ],
   "spr": [
    1,
    2
   ],
   "maxShield": 15,
   "beam": {
    "type": "FH-5",
    "chart": "R",
    "max": 4,
    "mods": [
     [
      1,
      8,
      2
     ],
     [
      9,
      16,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fs",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 2
    },
    {
     "arcs": "a",
     "bank": 3
    },
    {
     "arcs": "a",
     "bank": 3
    },
    {
     "arcs": "a",
     "bank": 4
    },
    {
     "arcs": "a",
     "bank": 4
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "f"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "loknar.png",
   "missile": {
    "type": "FP-6",
    "chart": "O",
    "arm": 1,
    "dmg": 12
   }
  },
  "d7m": {
   "name": "D-7M Class Cruiser (KLI)",
   "faction": "KLI",
   "ss": 20,
   "tpu": 44,
   "mpr": [
    3,
    1
   ],
   "spr": [
    1,
    2
   ],
   "maxShield": 12,
   "beam": {
    "type": "KD-8",
    "chart": "U",
    "max": 7,
    "mods": [
     [
      1,
      7,
      3
     ],
     [
      8,
      15,
      2
     ],
     [
      16,
      20,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fs",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 2
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "d7m.png",
   "missile": {
    "type": "KP-3",
    "chart": "R",
    "arm": 2,
    "dmg": 15
   }
  },
  "d10": {
   "name": "D-10 Riskadh Class Cruiser (KLI)",
   "faction": "KLI",
   "ss": 28,
   "tpu": 46,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    3
   ],
   "maxShield": 14,
   "beam": {
    "type": "KD-13",
    "chart": "X",
    "max": 5,
    "mods": [
     [
      1,
      7,
      3
     ],
     [
      8,
      15,
      2
     ],
     [
      16,
      22,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "f",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "fs",
     "bank": 3
    },
    {
     "arcs": "a",
     "bank": 4
    },
    {
     "arcs": "a",
     "bank": 4
    }
   ],
   "missileMounts": [
    {
     "arcs": "f"
    },
    {
     "arcs": "a"
    }
   ],
   "img": "d10.png",
   "missile": {
    "type": "KP-4",
    "chart": "Q",
    "arm": 2,
    "dmg": 18
   }
  },
  "d7a": {
   "name": "D-7A Painbringer Class Cruiser (KLI)",
   "faction": "KLI",
   "ss": 20,
   "tpu": 40,
   "mpr": [
    4,
    1
   ],
   "spr": [
    1,
    1
   ],
   "maxShield": 8,
   "beam": {
    "type": "KD-6",
    "chart": "T",
    "max": 6,
    "mods": [
     [
      1,
      18,
      1
     ]
    ]
   },
   "beamMounts": [
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fp",
     "bank": 1
    },
    {
     "arcs": "fs",
     "bank": 2
    },
    {
     "arcs": "fs",
     "bank": 2
    }
   ],
   "missileMounts": [],
   "img": "d7a.png"
  }
 },
 "charts": {
  "A": [
   8,
   6,
   4,
   3,
   3,
   1,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "B": [
   5,
   5,
   4,
   4,
   3,
   3,
   2,
   2,
   1,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "C": [
   10,
   8,
   6,
   5,
   4,
   3,
   3,
   1,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "D": [
   10,
   7,
   6,
   5,
   4,
   4,
   3,
   2,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "E": [
   10,
   7,
   6,
   5,
   4,
   4,
   3,
   2,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "F": [
   7,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "G": [
   10,
   7,
   6,
   5,
   4,
   4,
   3,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "H": [
   8,
   8,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "I": [
   10,
   8,
   7,
   6,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "J": [
   10,
   8,
   7,
   7,
   6,
   6,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "K": [
   10,
   10,
   8,
   7,
   6,
   6,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "L": [
   10,
   8,
   7,
   6,
   5,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "M": [
   10,
   10,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "N": [
   10,
   10,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "O": [
   10,
   10,
   8,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "P": [
   10,
   10,
   8,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "Q": [
   10,
   10,
   9,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "R": [
   10,
   10,
   8,
   8,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "S": [
   10,
   10,
   9,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   1,
   1,
   1,
   1,
   1,
   1
  ],
  "T": [
   10,
   10,
   9,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1
  ],
  "U": [
   10,
   10,
   9,
   8,
   7,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1
  ],
  "V": [
   10,
   10,
   9,
   8,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1,
   1
  ],
  "W": [
   10,
   10,
   10,
   9,
   8,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1
  ],
  "X": [
   10,
   10,
   10,
   9,
   8,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   1,
   1,
   1,
   1
  ],
  "Y": [
   10,
   10,
   10,
   9,
   8,
   8,
   7,
   7,
   6,
   6,
   5,
   5,
   4,
   4,
   3,
   3,
   3,
   2,
   2,
   2,
   2,
   1,
   1,
   1
  ]
 }
};
