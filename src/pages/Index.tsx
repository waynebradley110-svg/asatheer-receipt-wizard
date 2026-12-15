import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
// Update this page (the content is just a fallback if you fail to update the page)

const Index = () => {
  const { t: uiText } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">{uiText("Welcome to Your Blank App")}</h1>
        <p className="text-xl text-muted-foreground">{uiText("Start building your amazing project here!")}</p>
      </div>
    </div>
  );
};

export default Index;
