// Runs after every test in every file. Tests run in random order, so anything
// left in the document (fixtures, live regions) could break whichever runs next.
afterEach(function() {
	document.body.innerHTML = '';
});
