import os
import json
import tkinter as tk
from tkinter import filedialog, messagebox
from PIL import Image, ImageTk
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

ICON_DIR = os.path.join(BASE_DIR, "icon")
WENGINE_DIR = os.path.join(BASE_DIR, "w-engine")
THUMB_SIZE = (120, 120)


class ImageLinker:
    def __init__(self, root):
        self.root = root
        self.root.title("Character ↔ W-Engine Linker")
        self.root.geometry("600x400")

        self.character_file = None
        self.wengine_file = None
        self.photo_cache = {}

        self.build_ui()

    def build_ui(self):
        main = tk.Frame(self.root)
        main.pack(expand=True)

        # Character box
        self.char_frame = tk.Frame(main, width=150, height=150, bg="#ddd", relief="solid", bd=2)
        self.char_frame.grid(row=0, column=0, padx=30)
        self.char_frame.pack_propagate(False)
        self.char_frame.bind("<Button-1>", self.select_character)

        self.char_label = tk.Label(self.char_frame, text="+", font=("Arial", 40))
        self.char_label.pack(expand=True)

        # Arrow
        arrow = tk.Label(main, text="⇄", font=("Arial", 40))
        arrow.grid(row=0, column=1)

        # W-Engine box
        self.engine_frame = tk.Frame(main, width=150, height=150, bg="#ddd", relief="solid", bd=2)
        self.engine_frame.grid(row=0, column=2, padx=30)
        self.engine_frame.pack_propagate(False)
        self.engine_frame.bind("<Button-1>", self.select_wengine)

        self.engine_label = tk.Label(self.engine_frame, text="+", font=("Arial", 40))
        self.engine_label.pack(expand=True)

        # Save button
        save_btn = tk.Button(self.root, text="LƯU JSON", command=self.save_json)
        save_btn.pack(pady=20)

    def select_character(self, event=None):
        file = filedialog.askopenfilename(
            initialdir=ICON_DIR,
            filetypes=[("Images", "*.png *.jpg *.jpeg *.webp")]
        )
        if not file:
            return

        self.character_file = os.path.basename(file)
        self.display_image(file, self.char_label)

    def select_wengine(self, event=None):
        file = filedialog.askopenfilename(
            initialdir=WENGINE_DIR,
            filetypes=[("Images", "*.png *.jpg *.jpeg *.webp")]
        )
        if not file:
            return

        self.wengine_file = os.path.basename(file)
        self.display_image(file, self.engine_label)

    def display_image(self, path, label):
        img = Image.open(path)
        img.thumbnail(THUMB_SIZE)
        photo = ImageTk.PhotoImage(img)
        self.photo_cache[path] = photo
        label.config(image=photo, text="")

def save_json(self):
    if not self.character_file or not self.wengine_file:
        messagebox.showerror("Error", "Chưa chọn đủ Character và W-Engine.")
        return

    output_path = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "links.json"
    )

    new_entry = {
        "character_image": self.character_file,
        "w_engine_image": self.wengine_file
    }

    # Nếu file đã tồn tại → load dữ liệu cũ
    if os.path.exists(output_path):
        try:
            with open(output_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            if not isinstance(data, list):
                data = []
        except Exception:
            data = []
    else:
        data = []

    # Thêm mapping mới
    data.append(new_entry)

    # Ghi lại file
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    messagebox.showinfo("Success", "Đã lưu vào links.json")


if __name__ == "__main__":
    root = tk.Tk()
    app = ImageLinker(root)
    root.mainloop()