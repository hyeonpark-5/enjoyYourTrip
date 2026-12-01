// Kakao 지도 CustomOverlay의 content는 DOM 노드여야 하므로, 지도 마커·말풍선만 이 함수로 직접 만든다.

/** 원하는 태그를 만들고 속성·자식을 붙인다. 문자열 자식은 텍스트로 들어가므로 HTML로 해석되지 않는다. */
export function h(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
        if (value === undefined || value === null || value === false) return;
        if (key === "class") node.className = value;
        else if (key === "text") node.textContent = value;
        else if (key === "style") Object.assign(node.style, value);
        else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
        else if (key in node && key !== "list") node[key] = value;
        else node.setAttribute(key, value === true ? "" : value);
    });
    children.flat().forEach((child) => {
        if (child === undefined || child === null || child === false) return;
        node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
}
