// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/function.js
var __spreadArray = function(to, from, pack) {
  if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
    if (ar || !(i in from)) {
      if (!ar) ar = Array.prototype.slice.call(from, 0, i);
      ar[i] = from[i];
    }
  }
  return to.concat(ar || Array.prototype.slice.call(from));
};
function identity(a) {
  return a;
}
function flow(ab, bc, cd, de, ef, fg, gh, hi, ij) {
  switch (arguments.length) {
    case 1:
      return ab;
    case 2:
      return function() {
        return bc(ab.apply(this, arguments));
      };
    case 3:
      return function() {
        return cd(bc(ab.apply(this, arguments)));
      };
    case 4:
      return function() {
        return de(cd(bc(ab.apply(this, arguments))));
      };
    case 5:
      return function() {
        return ef(de(cd(bc(ab.apply(this, arguments)))));
      };
    case 6:
      return function() {
        return fg(ef(de(cd(bc(ab.apply(this, arguments))))));
      };
    case 7:
      return function() {
        return gh(fg(ef(de(cd(bc(ab.apply(this, arguments)))))));
      };
    case 8:
      return function() {
        return hi(gh(fg(ef(de(cd(bc(ab.apply(this, arguments))))))));
      };
    case 9:
      return function() {
        return ij(hi(gh(fg(ef(de(cd(bc(ab.apply(this, arguments)))))))));
      };
  }
  return;
}
function pipe(a, ab, bc, cd, de, ef, fg, gh, hi) {
  switch (arguments.length) {
    case 1:
      return a;
    case 2:
      return ab(a);
    case 3:
      return bc(ab(a));
    case 4:
      return cd(bc(ab(a)));
    case 5:
      return de(cd(bc(ab(a))));
    case 6:
      return ef(de(cd(bc(ab(a)))));
    case 7:
      return fg(ef(de(cd(bc(ab(a))))));
    case 8:
      return gh(fg(ef(de(cd(bc(ab(a)))))));
    case 9:
      return hi(gh(fg(ef(de(cd(bc(ab(a))))))));
    default: {
      var ret = arguments[0];
      for (var i = 1; i < arguments.length; i++) {
        ret = arguments[i](ret);
      }
      return ret;
    }
  }
}
var dual = function(arity, body) {
  var isDataFirst = typeof arity === "number" ? function(args) {
    return args.length >= arity;
  } : arity;
  return function() {
    var args = Array.from(arguments);
    if (isDataFirst(arguments)) {
      return body.apply(this, args);
    }
    return function(self) {
      return body.apply(void 0, __spreadArray([self], args, false));
    };
  };
};

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/internal.js
var none = { _tag: "None" };
var some = function(a) {
  return { _tag: "Some", value: a };
};
var isLeft = function(ma) {
  return ma._tag === "Left";
};
var left = function(e) {
  return { _tag: "Left", left: e };
};
var right = function(a) {
  return { _tag: "Right", right: a };
};

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/Functor.js
function as(F) {
  return function(self, b) {
    return F.map(self, function() {
      return b;
    });
  };
}
function asUnit(F) {
  var asM = as(F);
  return function(self) {
    return asM(self, void 0);
  };
}

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/Chain.js
function tap(M) {
  return function(first, f) {
    return M.chain(first, function(a) {
      return M.map(f(a), function() {
        return a;
      });
    });
  };
}

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/FromEither.js
function fromEitherK(F) {
  return function(f) {
    return flow(f, F.fromEither);
  };
}
function tapEither(F, M) {
  var fromEither2 = fromEitherK(F);
  var tapM = tap(M);
  return function(self, f) {
    return tapM(self, fromEither2(f));
  };
}

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/Either.js
var left2 = left;
var right2 = right;
var flatMap = /* @__PURE__ */ dual(2, function(ma, f) {
  return isLeft2(ma) ? ma : f(ma.right);
});
var _map = function(fa, f) {
  return pipe(fa, map(f));
};
var _ap = function(fab, fa) {
  return pipe(fab, ap(fa));
};
var URI = "Either";
var map = function(f) {
  return function(fa) {
    return isLeft2(fa) ? fa : right2(f(fa.right));
  };
};
var Functor = {
  URI,
  map: _map
};
var as2 = dual(2, as(Functor));
var asUnit2 = asUnit(Functor);
var apW = function(fa) {
  return function(fab) {
    return isLeft2(fab) ? fab : isLeft2(fa) ? fa : right2(fab.right(fa.right));
  };
};
var ap = apW;
var Chain = {
  URI,
  map: _map,
  ap: _ap,
  chain: flatMap
};
var FromEither = {
  URI,
  fromEither: identity
};
var isLeft2 = isLeft;
var getOrElseW = function(onLeft) {
  return function(ma) {
    return isLeft2(ma) ? onLeft(ma.left) : ma.right;
  };
};
var getOrElse = getOrElseW;
var tap2 = /* @__PURE__ */ dual(2, tap(Chain));
var _FromEither = {
  fromEither: FromEither.fromEither
};
var tryCatch = function(f, onThrow) {
  try {
    return right2(f());
  } catch (e) {
    return left2(onThrow(e));
  }
};
var chain = flatMap;

// backend/storage.ts
var FILE_NAME = "tasks.json";
var dataDir = "";
var tasksFile = "";
var queue = Promise.resolve();
async function initStorage(app) {
  const paths = await app.paths();
  dataDir = paths.data;
  tasksFile = `${dataDir}/${FILE_NAME}`;
  await tjs.makeDir(dataDir, { recursive: true });
  try {
    await tjs.stat(tasksFile);
  } catch {
    await tjs.writeFile(tasksFile, "[]");
  }
}
function storagePaths() {
  return { dataDir, tasksFile };
}
function isTask(value) {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value;
  return typeof candidate.id === "string" && typeof candidate.title === "string" && typeof candidate.notes === "string" && typeof candidate.createdAt === "string" && (candidate.dueDate === null || typeof candidate.dueDate === "string") && (candidate.completedAt === null || typeof candidate.completedAt === "string") && Array.isArray(candidate.tags) && candidate.tags.every((tag) => typeof tag === "string") && isBucket(candidate.bucket) && isStatus(candidate.status);
}
function isBucket(value) {
  return value === "inbox" || value === "today" || value === "anytime" || value === "someday";
}
function isStatus(value) {
  return value === "open" || value === "completed";
}
function decodeTasks(text) {
  return pipe(
    tryCatch(
      () => JSON.parse(text),
      () => "tasks.json \u4E0D\u662F\u5408\u6CD5 JSON"
    ),
    chain((value) => {
      if (!Array.isArray(value)) return left2("tasks.json \u7684\u6839\u8282\u70B9\u4E0D\u662F\u6570\u7EC4");
      const valid = value.filter(isTask);
      return valid.length === value.length ? right2(valid) : left2(`\u6709 ${value.length - valid.length} \u6761\u4EFB\u52A1\u6570\u636E\u65E0\u6CD5\u8BC6\u522B`);
    })
  );
}
async function readTasks() {
  const bytes = await tjs.readFile(tasksFile);
  const text = new TextDecoder().decode(bytes);
  return pipe(
    decodeTasks(text),
    getOrElse((message) => {
      console.error(`working-plane storage: ${message}`);
      return [];
    })
  );
}
function enqueue(operation) {
  const run = queue.then(operation, operation);
  queue = run.catch(() => void 0);
  return run;
}
async function writeTasks(tasks) {
  await tjs.writeFile(tasksFile, JSON.stringify(tasks, null, 2));
}

// backend/ids.ts
function makeId() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/NonEmptyArray.js
var isNonEmpty2 = function(as4) {
  return as4.length > 0;
};
var fromArray = function(as4) {
  return isNonEmpty2(as4) ? some(as4) : none;
};

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/Array.js
var copy = function(as4) {
  return as4.slice();
};
var sort = function(O) {
  return function(as4) {
    return as4.length <= 1 ? copy(as4) : as4.slice().sort(O.compare);
  };
};
var filter = function(predicate) {
  return function(as4) {
    return as4.filter(predicate);
  };
};

// src/domain/date.ts
var pad2 = (value) => String(value).padStart(2, "0");
function toIsoDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
function fromIsoDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}
function todayIso(now = /* @__PURE__ */ new Date()) {
  return toIsoDate(now);
}
function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = fromIsoDate(value);
  return toIsoDate(date) === value;
}
function compareIso(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

// src/domain/task.ts
function makeTask(id, draft, now = /* @__PURE__ */ new Date()) {
  return {
    id,
    title: draft.title.trim(),
    notes: draft.notes?.trim() ?? "",
    bucket: draft.bucket ?? "inbox",
    status: "open",
    dueDate: draft.dueDate ?? null,
    tags: draft.tags ?? [],
    createdAt: now.toISOString(),
    completedAt: null
  };
}
function applyTaskPatch(task, patch, now = /* @__PURE__ */ new Date()) {
  const defined = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== void 0)
  );
  const next = { ...task, ...defined };
  if (!patch.status || patch.status === task.status) return next;
  return {
    ...next,
    completedAt: patch.status === "completed" ? now.toISOString() : null
  };
}
var toOrdering = (value) => value < 0 ? -1 : value > 0 ? 1 : 0;
var taskOrd = {
  equals: (a, b) => compareTaskOrder(a, b) === 0,
  compare: (a, b) => toOrdering(compareTaskOrder(a, b))
};
function compareTaskOrder(a, b) {
  if (a.status !== b.status) return a.status === "open" ? -1 : 1;
  if (a.status === "completed") {
    return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
  }
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return compareIso(a.dueDate, b.dueDate);
  }
  return b.createdAt.localeCompare(a.createdAt);
}
function sortTasks(tasks) {
  return pipe([...tasks], sort(taskOrd));
}

// src/domain/views.ts
var VIEW_IDS = ["inbox", "today", "upcoming", "anytime", "someday", "logbook"];
function matchesView(task, view, today) {
  if (view === "logbook") return task.status === "completed";
  if (task.status === "completed") return false;
  switch (view) {
    case "inbox":
      return task.bucket === "inbox";
    case "today":
      return task.bucket === "today" || task.dueDate !== null && compareIso(task.dueDate, today) <= 0;
    case "upcoming":
      return task.dueDate !== null && compareIso(task.dueDate, today) > 0;
    case "anytime":
      return task.bucket === "anytime";
    case "someday":
      return task.bucket === "someday";
  }
}
function tasksForView(tasks, view, today) {
  return pipe(
    [...tasks],
    filter((task) => matchesView(task, view, today)),
    sortTasks
  );
}

// node_modules/.pnpm/fp-ts@2.16.11/node_modules/fp-ts/es6/Option.js
var none2 = none;
var some2 = some;
var getRight = function(ma) {
  return ma._tag === "Left" ? none2 : some2(ma.right);
};
var _map2 = function(fa, f) {
  return pipe(fa, map2(f));
};
var _ap2 = function(fab, fa) {
  return pipe(fab, ap2(fa));
};
var URI2 = "Option";
var map2 = function(f) {
  return function(fa) {
    return isNone(fa) ? none2 : some2(f(fa.value));
  };
};
var Functor2 = {
  URI: URI2,
  map: _map2
};
var as3 = dual(2, as(Functor2));
var asUnit3 = asUnit(Functor2);
var ap2 = function(fa) {
  return function(fab) {
    return isNone(fab) ? none2 : isNone(fa) ? none2 : some2(fab.value(fa.value));
  };
};
var flatMap2 = /* @__PURE__ */ dual(2, function(ma, f) {
  return isNone(ma) ? none2 : f(ma.value);
});
var Chain2 = {
  URI: URI2,
  map: _map2,
  ap: _ap2,
  chain: flatMap2
};
var orElse = dual(2, function(self, that) {
  return isNone(self) ? that() : self;
});
var fromEither = getRight;
var FromEither2 = {
  URI: URI2,
  fromEither
};
var isNone = function(fa) {
  return fa._tag === "None";
};
var matchW = function(onNone, onSome) {
  return function(ma) {
    return isNone(ma) ? onNone() : onSome(ma.value);
  };
};
var match = matchW;
var tap3 = /* @__PURE__ */ dual(2, tap(Chain2));
var tapEither2 = /* @__PURE__ */ dual(2, tapEither(FromEither2, Chain2));

// src/domain/validation.ts
var MAX_TAGS = 8;
var MAX_TAG_LENGTH = 24;
function validateTaskDraft(draft) {
  const title = draft.title.trim();
  const tags = draft.tags ?? [];
  const dueDate = draft.dueDate ?? null;
  const errors = [];
  if (title.length === 0) {
    errors.push({ field: "title", message: "\u4EFB\u52A1\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A" });
  } else if (title.length > 140) {
    errors.push({ field: "title", message: "\u6807\u9898\u4E0D\u80FD\u8D85\u8FC7 140 \u4E2A\u5B57\u7B26" });
  }
  if (dueDate !== null && !isIsoDate(dueDate)) {
    errors.push({ field: "dueDate", message: "\u65E5\u671F\u683C\u5F0F\u5E94\u4E3A yyyy-mm-dd" });
  }
  if (tags.length > MAX_TAGS) {
    errors.push({ field: "tags", message: `\u6700\u591A\u6DFB\u52A0 ${MAX_TAGS} \u4E2A\u6807\u7B7E` });
  } else if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    errors.push({ field: "tags", message: `\u5355\u4E2A\u6807\u7B7E\u4E0D\u80FD\u8D85\u8FC7 ${MAX_TAG_LENGTH} \u4E2A\u5B57\u7B26` });
  }
  const normalized = {
    title,
    notes: draft.notes?.trim() ?? "",
    bucket: draft.bucket ?? "inbox",
    dueDate,
    tags
  };
  return pipe(
    fromArray(errors),
    match(
      () => right2(normalized),
      (issues) => left2(issues)
    )
  );
}

// backend/tasks.ts
async function listTasks(query = {}) {
  const tasks = await readTasks();
  const filtered = tasks.filter((task) => {
    if (query.status !== void 0 && task.status !== query.status) return false;
    if (query.bucket !== void 0 && task.bucket !== query.bucket) return false;
    return true;
  });
  if (query.view !== void 0) {
    return tasksForView(filtered, query.view, query.today ?? todayIso());
  }
  return sortTasks(filtered);
}
async function getTask(id) {
  const tasks = await readTasks();
  return tasks.find((task) => task.id === id) ?? null;
}
async function createTask(draft) {
  const validated = validateTaskDraft(draft);
  if (isLeft2(validated)) throw new Error(validated.left[0].message);
  return enqueue(async () => {
    const tasks = await readTasks();
    const task = makeTask(makeId(), validated.right);
    await writeTasks([task, ...tasks]);
    return task;
  });
}
async function updateTask(id, patch) {
  const title = patch.title?.trim();
  if (title !== void 0 && title.length === 0) throw new Error("\u4EFB\u52A1\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A");
  const normalized = title === void 0 ? patch : { ...patch, title };
  return enqueue(async () => {
    const tasks = await readTasks();
    const current = tasks.find((task) => task.id === id);
    if (!current) throw new Error("\u4EFB\u52A1\u4E0D\u5B58\u5728\u6216\u5DF2\u88AB\u5220\u9664");
    const updated = applyTaskPatch(current, normalized);
    await writeTasks(tasks.map((task) => task.id === id ? updated : task));
    return updated;
  });
}
async function deleteTask(id) {
  await enqueue(async () => {
    const tasks = await readTasks();
    await writeTasks(tasks.filter((task) => task.id !== id));
  });
}

// backend/mcp.ts
var PROTOCOL_VERSION = "2025-06-18";
var SERVER_NAME = "working-plane";
var TASK_FIELDS = {
  notes: { type: "string", description: "\u4EFB\u52A1\u5907\u6CE8 / \u4E0A\u4E0B\u6587" },
  bucket: {
    type: "string",
    enum: ["inbox", "today", "anytime", "someday"],
    description: "\u5F52\u5C5E\u6E05\u5355\uFF1A\u6536\u4EF6\u7BB1 / \u4ECA\u5929 / \u968F\u65F6 / \u67D0\u5929"
  },
  dueDate: {
    type: ["string", "null"],
    description: "\u5230\u671F\u65E5\uFF0C\u683C\u5F0F yyyy-mm-dd\uFF1Bnull \u8868\u793A\u4E0D\u5B89\u6392\u65E5\u671F"
  },
  tags: { type: "array", items: { type: "string" }, description: "\u6807\u7B7E\u5217\u8868" }
};
var MCP_TOOLS = [
  {
    name: "list_tasks",
    description: "\u5217\u51FA\u4EFB\u52A1\uFF0C\u53EF\u6309\u72B6\u6001\u3001\u5F52\u5C5E\u6E05\u5355\u6216\u754C\u9762\u89C6\u56FE\u8FC7\u6EE4\u3002",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["open", "completed"], description: "\u4EFB\u52A1\u72B6\u6001" },
        bucket: {
          type: "string",
          enum: ["inbox", "today", "anytime", "someday"],
          description: "\u5F52\u5C5E\u6E05\u5355"
        },
        view: {
          type: "string",
          enum: ["inbox", "today", "upcoming", "anytime", "someday", "logbook"],
          description: "\u6309\u754C\u9762\u89C6\u56FE\u8FC7\u6EE4\uFF08\u4E0E\u4FA7\u680F\u4E00\u81F4\uFF09"
        }
      },
      additionalProperties: false
    }
  },
  {
    name: "get_task",
    description: "\u6309 id \u8BFB\u53D6\u5355\u4E2A\u4EFB\u52A1\u7684\u5B8C\u6574\u5185\u5BB9\u3002",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "\u4EFB\u52A1 id" } },
      required: ["id"],
      additionalProperties: false
    }
  },
  {
    name: "create_task",
    description: "\u521B\u5EFA\u4EFB\u52A1\u3002\u6807\u9898\u5FC5\u586B\uFF0C\u5176\u4F59\u5B57\u6BB5\u53EF\u9009\u3002",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "\u4EFB\u52A1\u6807\u9898\uFF081\u2013140 \u5B57\u7B26\uFF09" },
        ...TASK_FIELDS
      },
      required: ["title"],
      additionalProperties: false
    }
  },
  {
    name: "update_task",
    description: "\u5C40\u90E8\u66F4\u65B0\u4EFB\u52A1\uFF1A\u6807\u9898\u3001\u5907\u6CE8\u3001\u5F52\u5C5E\u3001\u72B6\u6001\u3001\u65E5\u671F\u4E0E\u6807\u7B7E\u3002",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "\u4EFB\u52A1 id" },
        title: { type: "string", description: "\u65B0\u6807\u9898" },
        status: {
          type: "string",
          enum: ["open", "completed"],
          description: "open = \u672A\u5B8C\u6210\uFF0Ccompleted = \u5DF2\u5B8C\u6210\uFF08\u8FDB\u5165\u65E5\u5FD7\uFF09"
        },
        ...TASK_FIELDS
      },
      required: ["id"],
      additionalProperties: false
    }
  },
  {
    name: "delete_task",
    description: "\u5220\u9664\u4EFB\u52A1\uFF08\u4E0D\u53EF\u6062\u590D\uFF09\u3002",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "\u4EFB\u52A1 id" } },
      required: ["id"],
      additionalProperties: false
    }
  }
];
function toolResult(data) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data
  };
}
function toolError(message) {
  return { content: [{ type: "text", text: message }], isError: true };
}
function stringArg(args, key) {
  const value = args[key];
  return typeof value === "string" ? value : void 0;
}
function stringArrayArg(args, key) {
  const value = args[key];
  if (!Array.isArray(value)) return void 0;
  return value.filter((item) => typeof item === "string");
}
function viewArg(args) {
  const value = stringArg(args, "view");
  return value !== void 0 && VIEW_IDS.includes(value) ? value : void 0;
}
function draftFrom(args) {
  const title = stringArg(args, "title");
  if (title === void 0) throw new Error("\u7F3A\u5C11 title");
  const dueDate = args.dueDate;
  return {
    title,
    notes: stringArg(args, "notes"),
    bucket: stringArg(args, "bucket"),
    dueDate: dueDate === null ? null : typeof dueDate === "string" ? dueDate : void 0,
    tags: stringArrayArg(args, "tags")
  };
}
function patchFrom(args) {
  const dueDate = args.dueDate;
  const patch = {
    title: stringArg(args, "title"),
    notes: stringArg(args, "notes"),
    bucket: stringArg(args, "bucket"),
    status: stringArg(args, "status"),
    tags: stringArrayArg(args, "tags")
  };
  if (dueDate === null || typeof dueDate === "string") patch.dueDate = dueDate;
  return patch;
}
async function callTool(name, rawArgs) {
  const args = typeof rawArgs === "object" && rawArgs !== null && !Array.isArray(rawArgs) ? rawArgs : {};
  switch (name) {
    case "list_tasks": {
      const tasks = await listTasks({
        status: stringArg(args, "status"),
        bucket: stringArg(args, "bucket"),
        view: viewArg(args)
      });
      return toolResult({ tasks });
    }
    case "get_task": {
      const id = stringArg(args, "id");
      if (!id) throw new Error("\u7F3A\u5C11 id");
      const task = await getTask(id);
      if (!task) throw new Error(`\u4EFB\u52A1\u4E0D\u5B58\u5728\uFF1A${id}`);
      return toolResult({ task });
    }
    case "create_task": {
      const task = await createTask(draftFrom(args));
      return toolResult({ task });
    }
    case "update_task": {
      const id = stringArg(args, "id");
      if (!id) throw new Error("\u7F3A\u5C11 id");
      const task = await updateTask(id, patchFrom(args));
      return toolResult({ task });
    }
    case "delete_task": {
      const id = stringArg(args, "id");
      if (!id) throw new Error("\u7F3A\u5C11 id");
      await deleteTask(id);
      return toolResult({ ok: true });
    }
    default:
      throw new Error(`\u672A\u77E5\u5DE5\u5177\uFF1A${name}`);
  }
}
function createMcpServer(options) {
  const sessionId = crypto.randomUUID();
  const log = options.onLog ?? (() => {
  });
  const authorized = (request) => {
    const header = request.headers.get("authorization") ?? "";
    const bearer = /^Bearer\s+(.+)$/i.exec(header.trim())?.[1]?.trim();
    if (bearer === options.token) return true;
    try {
      return new URL(request.url).searchParams.get("token") === options.token;
    } catch {
      return false;
    }
  };
  async function handleRpc(message) {
    const id = message.id ?? null;
    const respond = (result) => ({ jsonrpc: "2.0", id, result });
    switch (message.method) {
      case "initialize":
        return respond({
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, title: "Working Plane", version: options.version },
          instructions: "Working Plane \u4EFB\u52A1\u670D\u52A1\uFF1A\u7528 list_tasks \u8BFB\u53D6\u4EFB\u52A1\uFF0Ccreate_task/update_task/delete_task \u5199\u56DE\u3002"
        });
      case "notifications/initialized":
        return null;
      case "ping":
        return respond({});
      case "tools/list":
        return respond({ tools: MCP_TOOLS });
      case "tools/call": {
        const params = message.params ?? {};
        const name = typeof params.name === "string" ? params.name : "";
        options.onCall?.();
        try {
          return respond(await callTool(name, params.arguments ?? {}));
        } catch (cause) {
          return respond(toolError(cause instanceof Error ? cause.message : "\u5DE5\u5177\u6267\u884C\u5931\u8D25"));
        }
      }
      default:
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `\u672A\u77E5\u65B9\u6CD5\uFF1A${message.method}` }
        };
    }
  }
  async function handleBody(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        body: JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON \u89E3\u6790\u5931\u8D25" } }),
        status: 400
      };
    }
    const batch = Array.isArray(parsed);
    const messages = Array.isArray(parsed) ? parsed : [parsed];
    const responses = [];
    for (const item of messages) {
      const candidate = item;
      if (!candidate || candidate.jsonrpc !== "2.0" || typeof candidate.method !== "string") {
        responses.push({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "\u65E0\u6548\u7684 JSON-RPC \u8BF7\u6C42" } });
        continue;
      }
      const response = await handleRpc(candidate);
      if (response !== null) responses.push(response);
    }
    if (responses.length === 0) return { body: "", status: 202 };
    return { body: JSON.stringify(batch ? responses : responses[0]), status: 200 };
  }
  const headers = (extra) => {
    const result = new Headers({
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "mcp-session-id": sessionId
    });
    for (const [key, value] of Object.entries(extra ?? {})) result.set(key, value);
    return result;
  };
  async function handleFetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "ok",
          name: SERVER_NAME,
          version: options.version,
          protocol: PROTOCOL_VERSION,
          tools: MCP_TOOLS.length
        }),
        { status: 200, headers: headers() }
      );
    }
    if (url.pathname !== "/mcp") {
      return new Response(JSON.stringify({ error: "not_found" }), { status: 404, headers: headers() });
    }
    if (!authorized(request)) {
      return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: headers() });
    }
    if (request.method === "DELETE") return new Response(null, { status: 204, headers: headers() });
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "method_not_allowed" }), {
        status: 405,
        headers: headers({ allow: "POST, DELETE" })
      });
    }
    const { body, status } = await handleBody(await request.text());
    return new Response(body === "" ? null : body, { status, headers: headers() });
  }
  return {
    async start() {
      const serve = (port2) => tjs.serve({ fetch: handleFetch, port: port2, listenIp: "127.0.0.1" });
      let server;
      try {
        server = serve(options.port);
      } catch {
        log(`port ${options.port} busy, picking a free one`);
        server = serve(0);
      }
      const base = `http://127.0.0.1:${server.port}`;
      return {
        port: server.port,
        url: `${base}/mcp`,
        close: () => server.close()
      };
    }
  };
}

// backend/mcpService.ts
var DEFAULT_PORT = 7317;
var handle = null;
var token = "";
var enabled = true;
var port = DEFAULT_PORT;
var calls = 0;
var lastCallAt = null;
var error = null;
var descriptor = null;
async function writeDescriptor() {
  if (!handle) return null;
  const { dataDir: dataDir2 } = storagePaths();
  if (!dataDir2) return null;
  const file = `${dataDir2}/mcp.json`;
  const health = handle.url.replace(/\/mcp$/, "/health");
  const payload = {
    name: SERVER_NAME,
    transport: "http",
    url: handle.url,
    health,
    authorization: `Bearer ${token}`,
    token,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    config: {
      mcpServers: {
        [SERVER_NAME]: {
          type: "http",
          url: handle.url,
          headers: { Authorization: `Bearer ${token}` }
        }
      }
    }
  };
  await tjs.writeFile(file, JSON.stringify(payload, null, 2));
  return file;
}
async function startMcp(app) {
  if (handle || !enabled) return;
  try {
    const info = await app.info();
    const server = createMcpServer({
      port,
      token,
      version: info.version,
      onCall: () => {
        calls += 1;
        lastCallAt = (/* @__PURE__ */ new Date()).toISOString();
      },
      onLog: (message) => console.error(`working-plane mcp: ${message}`)
    });
    handle = await server.start();
    port = handle.port;
    await app.store.set("mcp.port", port);
    descriptor = await writeDescriptor();
    error = null;
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
    handle = null;
    console.error(`working-plane mcp: \u542F\u52A8\u5931\u8D25 ${error}`);
  }
}
async function stopMcp() {
  if (!handle) return;
  const current = handle;
  handle = null;
  descriptor = null;
  await current.close();
}
async function initMcp(app) {
  const savedToken = await app.store.get("mcp.token");
  token = typeof savedToken === "string" && savedToken.length > 0 ? savedToken : makeId();
  if (token !== savedToken) await app.store.set("mcp.token", token);
  const savedPort = Number(await app.store.get("mcp.port"));
  port = Number.isFinite(savedPort) && savedPort > 0 ? savedPort : DEFAULT_PORT;
  const savedEnabled = await app.store.get("mcp.enabled");
  enabled = savedEnabled !== false;
  if (enabled) await startMcp(app);
}
function mcpStatus() {
  return {
    enabled,
    running: handle !== null,
    port,
    url: handle?.url ?? null,
    token,
    calls,
    lastCallAt,
    error,
    tools: { total: MCP_TOOLS.length },
    descriptor,
    config: handle ? {
      mcpServers: {
        [SERVER_NAME]: {
          type: "http",
          url: handle.url,
          headers: { Authorization: `Bearer ${token}` }
        }
      }
    } : null
  };
}

// src/shared/taskApi.ts
var TASK_API = {
  list: "tasks:list",
  create: "tasks:create",
  update: "tasks:update",
  remove: "tasks:delete",
  mcpStatus: "mcp:status"
};

// backend/api.ts
function asRecord(value) {
  if (typeof value !== "object" || value === null) throw new Error("\u8BF7\u6C42\u53C2\u6570\u5FC5\u987B\u662F\u5BF9\u8C61");
  return value;
}
function requireString(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) throw new Error(`\u7F3A\u5C11 ${label}`);
  return value;
}
var api = {
  [TASK_API.list]: async (payload) => ({
    tasks: await listTasks(payload ?? {})
  }),
  [TASK_API.create]: async (payload) => {
    const input = asRecord(payload);
    requireString(input.draft?.title ?? "", "\u4EFB\u52A1\u6807\u9898");
    return { task: await createTask(input.draft) };
  },
  [TASK_API.update]: async (payload) => {
    const input = asRecord(payload);
    const id = requireString(input.id, "\u4EFB\u52A1 id");
    return { task: await updateTask(id, input.patch ?? {}) };
  },
  [TASK_API.remove]: async (payload) => {
    const input = asRecord(payload);
    await deleteTask(requireString(input.id, "\u4EFB\u52A1 id"));
    return { ok: true };
  },
  [TASK_API.mcpStatus]: () => mcpStatus()
};

// backend/main.ts
async function init(app) {
  await initStorage(app);
  await initMcp(app);
}
async function onQuit() {
  await stopMcp();
}
function onBeforeQuit() {
  return true;
}
export {
  api,
  init,
  onBeforeQuit,
  onQuit
};
