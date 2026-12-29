import { readFileSync, writeFileSync } from "node:fs";
// lib/bibtex/parser.ts
/**
* @credits https://github.com/FlamingTempura/bibtex-tidy
*/
var RootNode = class {
	init;
	children;
	type = "root";
	constructor(init, children = []) {
		this.init = init;
		this.children = children;
	}
};
var TextNode = class {
	init;
	parent;
	text;
	type = "text";
	constructor(init, parent, text) {
		this.init = init;
		this.parent = parent;
		this.text = text;
		parent.children.push(this);
	}
};
var BlockNode = class {
	init;
	parent;
	type = "block";
	command = "";
	block;
	/** Position after the block, or undefined when it goes to the end of the input */
	end;
	constructor(init, parent) {
		this.init = init;
		this.parent = parent;
		parent.children.push(this);
	}
};
var CommentNode = class {
	init;
	parent;
	raw;
	braces;
	parens;
	type = "comment";
	quoted = false;
	constructor(init, parent, raw, braces, parens) {
		this.init = init;
		this.parent = parent;
		this.raw = raw;
		this.braces = braces;
		this.parens = parens;
		parent.block = this;
	}
};
var PreambleNode = class {
	init;
	parent;
	raw;
	braces;
	parens;
	type = "preamble";
	quoted = false;
	constructor(init, parent, raw, braces, parens) {
		this.init = init;
		this.parent = parent;
		this.raw = raw;
		this.braces = braces;
		this.parens = parens;
		parent.block = this;
	}
};
var StringNode = class {
	init;
	parent;
	raw;
	braces;
	parens;
	type = "string";
	quoted = false;
	constructor(init, parent, raw, braces, parens) {
		this.init = init;
		this.parent = parent;
		this.raw = raw;
		this.braces = braces;
		this.parens = parens;
		parent.block = this;
	}
};
var EntryNode = class {
	init;
	parent;
	close;
	type = "entry";
	key;
	fields;
	constructor(init, parent, close) {
		this.init = init;
		this.parent = parent;
		this.close = close;
		parent.block = this;
		this.fields = [];
	}
};
var FieldNode = class {
	init;
	parent;
	name;
	type = "field";
	/** Each value is concatenated */
	value;
	constructor(init, parent, name = "") {
		this.init = init;
		this.parent = parent;
		this.name = name;
		this.value = new ConcatNode(init, this);
	}
};
var ConcatNode = class {
	init;
	parent;
	type = "concat";
	concat;
	canConsumeValue = true;
	constructor(init, parent) {
		this.init = init;
		this.parent = parent;
		this.concat = [];
	}
	toString() {
		return this.concat.map((cn) => cn.value).join("").trim();
	}
};
var LiteralNode = class {
	init;
	parent;
	value;
	type = "literal";
	constructor(init, parent, value) {
		this.init = init;
		this.parent = parent;
		this.value = value;
		parent.concat.push(this);
	}
};
var BracedNode = class {
	init;
	parent;
	type = "braced";
	value = "";
	/** Used to count opening and closing braces */
	depth = 0;
	constructor(init, parent) {
		this.init = init;
		this.parent = parent;
		parent.concat.push(this);
	}
};
var QuotedNode = class {
	init;
	parent;
	type = "quoted";
	value = "";
	/** Used to count opening and closing braces */
	depth = 0;
	constructor(init, parent) {
		this.init = init;
		this.parent = parent;
		parent.concat.push(this);
	}
};
function generateAST(input) {
	const rootNode = new RootNode(0);
	let node = rootNode;
	let line = 1;
	let column = 0;
	for (let i = 0; i < input.length; i++) {
		const char = input[i];
		const prev = input[i - 1];
		if (char === "\n") {
			line++;
			column = 0;
		} else column++;
		switch (node.type) {
			case "root": {
				const closed = node.children.at(-1);
				if (closed?.type === "block") closed.end = i;
				node = char === "@" ? new BlockNode(i, node) : new TextNode(i, node, char);
				break;
			}
			case "text":
				if (char === "@" && /[\s\r\n}]/.test(prev)) node = new BlockNode(i, node.parent);
				else node.text += char;
				break;
			case "block":
				if (char === "@") {
					const prevNode = node.parent.children[node.parent.children.length - 2];
					if (prevNode?.type === "text") prevNode.text += `@${node.command}`;
					else {
						node.parent.children.pop();
						new TextNode(node.init, node.parent, `@${node.command}`);
						node.parent.children.push(node);
					}
					node.init = i;
					node.command = "";
				} else if (char === "{" || char === "(") {
					const commandTrimmed = node.command.trim();
					if (commandTrimmed === "" || /\s/.test(commandTrimmed)) {
						node.parent.children.pop();
						node = new TextNode(i, node.parent, `@${node.command}${char}`);
					} else {
						node.command = commandTrimmed;
						const command = node.command.toLowerCase();
						const [braces, parens] = char === "{" ? [1, 0] : [0, 1];
						const raw = `@${command}${char}`;
						switch (command) {
							case "string":
								node = new StringNode(i, node, raw, braces, parens);
								break;
							case "preamble":
								node = new PreambleNode(i, node, raw, braces, parens);
								break;
							case "comment":
								node = new CommentNode(i, node, raw, braces, parens);
								break;
							default: node = new EntryNode(i + 1, node, char === "{" ? "}" : ")");
						}
					}
				} else if (char.match(/[=#,})[\]]/)) {
					node.parent.children.pop();
					node = new TextNode(i, node.parent, `@${node.command}${char}`);
				} else node.command += char;
				break;
			case "comment":
			case "string":
			case "preamble":
				if (char === "{") node.braces++;
				else if (char === "}" && node.braces > 0) node.braces--;
				else if (node.braces === 0) {
					if (char === "\"" && node.type !== "comment") node.quoted = !node.quoted;
					else if (char === "(" && !node.quoted) node.parens++;
					else if (char === ")" && !node.quoted) node.parens--;
				}
				node.raw += char;
				if (node.braces === 0 && node.parens === 0) node = node.parent.parent;
				break;
			case "entry":
				if (char === "}" || char === node.close) node = node.parent.parent;
				else if (char === ",") node = new FieldNode(i + 1, node);
				else if (char === "=") {
					if (!node.key || /[\s#()[\]]/.test(input.slice(node.init, i).trim())) throw new BibTeXSyntaxError(input, node, i, line, column);
					const field = new FieldNode(node.init, node, node.key);
					node.fields.push(field);
					node.key = void 0;
					node = field.value;
				} else if (isWhitespace(char)) {
					if (!node.key) node.init = i + 1;
				} else if (char === "{" || char === "(" && (node.close === ")" || node.key?.includes("@")) || /[#()[\]]/.test(char) && /\s/.test(input.slice(node.init, i))) throw new BibTeXSyntaxError(input, node, i, line, column);
				else node.key = (node.key ?? "") + char;
				break;
			case "field":
				if (char === "}" || char === ")") {
					node.name = node.name.trim();
					node = node.parent.parent.parent;
				} else if (char === "=") {
					node.name = node.name.trim();
					node = node.value;
				} else if (char === ",") {
					node.name = node.name.trim();
					node = new FieldNode(i + 1, node.parent);
				} else if (/[=,{}()[\]]/.test(char)) throw new BibTeXSyntaxError(input, node, i, line, column);
				else if (!node.name) {
					if (!isWhitespace(char)) {
						node.parent.fields.push(node);
						node.name = char;
					} else node.init += 1;
				} else node.name += char;
				break;
			case "concat":
				if (isWhitespace(char)) break;
				else if (node.canConsumeValue) {
					if (/[#=,}()[\]]/.test(char)) throw new BibTeXSyntaxError(input, node, i, line, column);
					else {
						node.canConsumeValue = false;
						if (char === "{") node = new BracedNode(i, node);
						else if (char === "\"") node = new QuotedNode(i, node);
						else node = new LiteralNode(i, node, char);
					}
				} else if (char === ",") node = new FieldNode(i + 1, node.parent.parent);
				else if (char === "}" || char === ")") node = node.parent.parent.parent.parent;
				else if (char === "#") node.canConsumeValue = true;
				else throw new BibTeXSyntaxError(input, node, i, line, column);
				break;
			case "literal":
				if (isWhitespace(char)) node = node.parent;
				else if (char === ",") node = new FieldNode(i + 1, node.parent.parent.parent);
				else if (char === "}" || char === ")") node = node.parent.parent.parent.parent.parent;
				else if (char === "#") {
					node = node.parent;
					node.canConsumeValue = true;
				} else node.value += char;
				break;
			case "braced":
				if (char === "}" && node.depth === 0) {
					node = node.parent;
					break;
				} else if (char === "{") node.depth++;
				else if (char === "}") node.depth--;
				node.value += char;
				break;
			case "quoted":
				if (char === "\"" && node.depth === 0) {
					node = node.parent;
					break;
				} else if (char === "{") node.depth++;
				else if (char === "}") {
					node.depth--;
					if (node.depth < 0) throw new BibTeXSyntaxError(input, node, i, line, column);
				}
				node.value += char;
		}
	}
	return rootNode;
}
function isWhitespace(string) {
	return /^[ \t\n\r]*$/.test(string);
}
var BibTeXSyntaxError = class extends Error {
	node;
	pos;
	line;
	column;
	char;
	constructor(input, node, pos, line, column) {
		super(`Line ${line}:${column}: Syntax Error in ${node.type}\n` + input.slice(Math.max(0, pos - 20), pos) + ">>" + input[pos] + "<<" + input.slice(pos + 1, pos + 20));
		this.node = node;
		this.pos = pos;
		this.line = line;
		this.column = column;
		this.name = "Syntax Error";
		this.char = input[pos];
	}
};
// cli/venues.ts
const USAGE = `Usage: venues.mjs list <file.bib>
       venues.mjs apply <file.bib> <renames.json>

  list   Print each value of booktitle and journal, with the citation keys that use it, as JSON
  apply  Replace the values given as {"current value": "new value"}, and nothing else. The current
         values must be written as in the list, and the new ones must keep their numbers, such as
         the year and the edition, which may change between "32nd" and "XXXII". They may leave out
         the year if it is also in the year field and, if the only number is a year, add the
         edition. If any of them is refused, the file is not changed
`;
const read = (file) => new TextDecoder("utf-8", {
	fatal: true,
	ignoreBOM: true
}).decode(readFileSync(file));
const YEAR = /^(19|20)\d\d$/;
/** The delimited values of booktitle and journal. Concatenations, @string names and empty values are left out. */
const venues = (ast) => ast.children.flatMap((child) => {
	if (child.type !== "block" || child.block?.type !== "entry") return [];
	const { key, fields } = child.block;
	const years = fields.find(({ name }) => /^year$/i.test(name.trim()))?.value.concat ?? [];
	const year = years.length === 1 ? years[0].value.trim() : "";
	return fields.flatMap(({ name, value: { concat } }) => {
		const [part] = concat;
		if (!/^(booktitle|journal)$/i.test(name.trim())) return [];
		if (concat.length !== 1 || part.type === "literal" || !part.value.trim()) return [];
		return [{
			key,
			part,
			year: YEAR.test(year) ? year : void 0
		}];
	});
});
const content = (ast) => JSON.stringify(ast, (name, value) => [
	"parent",
	"init",
	"end"
].includes(name) ? void 0 : value);
/** Editions up to 99, in upper case and before a word, unlike acronyms such as "(IV)", "I/O" and "MM" */
const ROMAN = /(?<![^\s~])(?=[IVXL])(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})(?=[\s~]+[\p{L}{\\])/gu;
const ROMAN_VALUES = {
	I: 1,
	V: 5,
	X: 10,
	L: 50,
	C: 100
};
const fromRoman = (roman) => [...roman].map((letter) => ROMAN_VALUES[letter]).reduce((sum, value, i, all) => sum + (value < all[i + 1] ? -value : value), 0);
/** The value with its Roman numerals as ordinals, so that "XXXII" and "32nd" are the same edition */
const withOrdinals = (value) => value.replace(ROMAN, (roman) => `${fromRoman(roman)}th`);
/** The different numbers of a value: a form may repeat the year, as in "2020 IEEE S&P (SP 2020)".
* The year of the entry may have two digits, as in "ICSME '16" and "(ICSME 16)" */
const numbers = (value, year) => [...new Set(withOrdinals(value).replace(/(?:['’]|(?<!\d)(?=\d\d\)))(\d\d)(?!\d)/g, (text, digits) => year?.endsWith(digits) ? year : text).match(/\d+/g))];
/** Whether the new value keeps the numbers, except for the year of the entry, which it may leave out,
* and for the edition, which it may add when the only number is a year */
function keepsNumbers(from, to, year) {
	const before = numbers(from, year);
	const after = numbers(to, year);
	if (before.some((number) => number !== year && !after.includes(number))) return false;
	const added = after.filter((number) => !before.includes(number));
	if (!added.length) return true;
	return before.length === 1 && YEAR.test(before[0]) && added.length === 1 && /\b\d{1,3}(st|nd|rd|th)\b/i.test(withOrdinals(to));
}
function listVenues(text) {
	const keys = /* @__PURE__ */ new Map();
	for (const { key, part } of venues(generateAST(text))) {
		const value = part.value.trim();
		keys.set(value, [...keys.get(value) ?? [], key ?? "(no key)"]);
	}
	return Object.fromEntries(keys);
}
function renameVenues(text, renames) {
	if (!renames || typeof renames !== "object" || Array.isArray(renames)) throw new Error("The renames must be an object of current and new values");
	const pending = new Map(Object.entries(renames));
	for (const [from, to] of pending) if (typeof to !== "string" || !to || to !== to.trim()) throw new Error(`The new value of "${from}" must be a text without spaces around it`);
	const ast = generateAST(text);
	const found = /* @__PURE__ */ new Set();
	let result = "";
	let end = 0;
	for (const { part, year } of venues(ast)) {
		const from = part.value.trim();
		const to = pending.get(from);
		if (to === void 0) continue;
		if (!keepsNumbers(from, to, year)) throw new Error(`"${to}" does not have the same numbers as "${from}"`);
		found.add(from);
		const start = part.init + 1 + part.value.indexOf(from);
		result += text.slice(end, start) + to;
		end = start + from.length;
		part.value = part.value.replace(from, () => to);
	}
	result += text.slice(end);
	for (const from of pending.keys()) if (!found.has(from)) throw new Error(`No booktitle or journal is "${from}"`);
	let same = false;
	try {
		same = content(generateAST(result)) === content(ast);
	} catch {}
	if (!same) throw new Error("A new value has braces or quotes that do not match");
	return result;
}
/** Runs the command and returns its exit code */
function main([command, file, renames, ...rest]) {
	try {
		if (command === "list" && file && !renames) process.stdout.write(`${JSON.stringify(listVenues(read(file)), null, 2)}\n`);
		else if (command === "apply" && renames && !rest.length) writeFileSync(file, renameVenues(read(file), JSON.parse(read(renames))));
		else {
			console.error(USAGE);
			return 1;
		}
		return 0;
	} catch (error) {
		console.error(`error: ${error.message}`);
		return 1;
	}
}
// cli/venues-index.ts
process.exitCode = main(process.argv.slice(2));
export {};
